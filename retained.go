package main

import (
	"encoding/binary"
	"errors"
	"io"
	"sync"
	"time"
)

// One local client owns a retained terminal at a time. The protocol never
// accepts an executable, command line, directory, or environment on attach.
const replayLimit = 1024 * 1024

type terminalIO interface {
	io.ReadWriteCloser
	Resize(int, int) error
	Fd() uintptr
}
type terminalBuffer struct {
	mu     sync.Mutex
	tail   []byte
	unread int
	wake   chan struct{}
}

func newTerminalBuffer() *terminalBuffer { return &terminalBuffer{wake: make(chan struct{}, 1)} }
func (b *terminalBuffer) add(p []byte) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if len(p) > replayLimit {
		p = p[len(p)-replayLimit:]
	}
	b.tail = append(b.tail, p...)
	if len(b.tail) > replayLimit {
		b.tail = b.tail[len(b.tail)-replayLimit:]
	}
	b.unread = min(len(b.tail), b.unread+len(p))
	select {
	case b.wake <- struct{}{}:
	default:
	}
}
func (b *terminalBuffer) take(replay bool) []byte {
	if !replay {
		b.mu.Lock()
		wait := b.unread == 0
		b.mu.Unlock()
		if wait {
			select {
			case <-b.wake:
			case <-time.After(55 * time.Millisecond):
			}
		}
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	if replay {
		b.unread = len(b.tail)
	}
	start := len(b.tail) - b.unread
	n := b.unread
	if !replay {
		n = min(n, 8192)
	}
	b.unread -= n
	return append([]byte(nil), b.tail[start:start+n]...)
}
func sendPacket(w io.Writer, op byte, p []byte) error {
	var header [5]byte
	header[0] = op
	binary.LittleEndian.PutUint32(header[1:], uint32(len(p)))
	if _, err := w.Write(header[:]); err != nil {
		return err
	}
	if len(p) > 0 {
		if n, err := w.Write(p); err != nil {
			return err
		} else if n != len(p) {
			return io.ErrShortWrite
		}
	}
	return nil
}
func readPacket(r io.Reader, limit int) (byte, []byte, error) {
	var header [5]byte
	if _, err := io.ReadFull(r, header[:]); err != nil {
		return 0, nil, err
	}
	n := binary.LittleEndian.Uint32(header[1:])
	if n > uint32(limit) {
		return 0, nil, errClosed
	}
	p := make([]byte, n)
	_, err := io.ReadFull(r, p)
	return header[0], p, err
}
func dimensions(cols, rows int) []byte {
	b := make([]byte, 4)
	binary.LittleEndian.PutUint16(b, uint16(cols))
	binary.LittleEndian.PutUint16(b[2:], uint16(rows))
	return b
}

// A pipe disconnect detaches. Only an explicit stop ends the WSL process.
func serveTerminal(pipe io.ReadWriter, dev terminalIO, b *terminalBuffer) bool {
	attached := false
	for {
		op, p, err := readPacket(pipe, 65536)
		if err != nil || !attached && op != 'A' {
			return false
		}
		var out []byte
		switch op {
		case 'A', 'S':
			if len(p) != 4 || op == 'A' && attached {
				return false
			}
			w, h := int(binary.LittleEndian.Uint16(p)), int(binary.LittleEndian.Uint16(p[2:]))
			if !validSize(w, h) || dev.Resize(w, h) != nil {
				return false
			}
			if op == 'A' {
				attached = true
				out = b.take(true)
			}
		case 'R':
			out = b.take(false)
		case 'W':
			if n, e := dev.Write(p); e != nil || n != len(p) {
				return false
			}
		case 'X':
			_ = sendPacket(pipe, op, nil)
			return true
		default:
			return false
		}
		if sendPacket(pipe, op, out) != nil {
			return false
		}
	}
}

type terminalLink struct {
	mu   sync.Mutex
	pipe io.ReadWriteCloser
	host int
}

func (l *terminalLink) call(op byte, p []byte) ([]byte, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.pipe == nil {
		return nil, errClosed
	}
	if err := sendPacket(l.pipe, op, p); err != nil {
		return nil, err
	}
	ack, out, err := readPacket(l.pipe, replayLimit)
	if err != nil || ack != op {
		return nil, errClosed
	}
	return out, nil
}
func (l *terminalLink) Read(p []byte) (int, error) {
	b, err := l.call('R', nil)
	if len(b) > len(p) {
		return 0, io.ErrShortBuffer
	}
	return copy(p, b), err
}
func (l *terminalLink) Write(p []byte) (int, error) {
	if _, err := l.call('W', p); err != nil {
		return 0, err
	}
	return len(p), nil
}
func (l *terminalLink) Resize(w, h int) error {
	if !validSize(w, h) {
		return errors.New("잘못된 크기")
	}
	_, err := l.call('S', dimensions(w, h))
	return err
}
func (l *terminalLink) Fd() uintptr { return ^uintptr(0) }
func (l *terminalLink) Close() error {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.pipe == nil {
		return nil
	}
	err := l.pipe.Close()
	l.pipe = nil
	return err
}
func (c *Console) needsClosePrompt() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.threads) > 0 {
		return true
	}
	for _, s := range c.slots {
		if s.link == nil {
			return true
		}
	}
	return false
}
