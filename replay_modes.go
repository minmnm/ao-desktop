package main

import (
	"bytes"
	"strings"
)

// When the beginning of a retained PTY stream expires, its alternate-screen
// and wheel flags can expire with it. Keep only those flags, not old lines.
// A fresh client must see them *before* it parses the retained screen updates.
type replayModes struct {
	alt, sgr bool
	mouse    string
	partial  [48]byte
	n        int
}

func (m *replayModes) discard(data []byte) {
	for len(data) > 0 {
		if m.n == 0 {
			i := bytes.IndexByte(data, 0x1b)
			if i < 0 {
				return
			}
			data = data[i:]
		}
		c := data[0]
		data = data[1:]
		switch {
		case c == 0x1b:
			m.n = 1
		case m.n == 1 && c == 'c':
			*m = replayModes{}
		case m.n == 1 && c == '[', m.n == 2 && c == '?':
			m.n++
		case m.n >= 3 && (c == ';' || c >= '0' && c <= '9') && m.n < len(m.partial):
			m.partial[m.n] = c
			m.n++
		case m.n > 3 && (c == 'h' || c == 'l'):
			on := c == 'h'
			for _, mode := range strings.Split(string(m.partial[3:m.n]), ";") {
				switch mode {
				case "1049", "1047", "47":
					m.alt = on
					if !on {
						m.mouse = ""
						m.sgr = false
					}
				case "1006":
					m.sgr = on
				case "1000", "1002", "1003":
					if on {
						m.mouse = mode
					} else {
						m.mouse = ""
					}
				}
			}
			m.n = 0
		default:
			m.n = 0
		}
	}
}

func (m replayModes) prefix() []byte {
	if !m.alt {
		return nil
	}
	// Restore mouse tracking only with its SGR encoding and a known mode.
	if m.sgr && m.mouse != "" {
		return []byte("\x1b[?1049h\x1b[?" + m.mouse + ";1006h")
	}
	return []byte("\x1b[?1049h")
}
