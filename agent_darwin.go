package main

/*
#include <libproc.h>
*/
import "C"

import (
	"strings"
	"unsafe"
)

// Only query the foreground job of our own PTY. Never read arguments or environment.
func (c *Console) Agent(id string) string {
	s := c.get(id)
	if s == nil {
		return ""
	}
	pid := chatTarget(s)
	if pid <= 0 {
		return ""
	}
	var buf [256]byte
	n := C.proc_name(C.int(pid), unsafe.Pointer(&buf[0]), C.uint32_t(len(buf)))
	if n < 1 || int(n) > len(buf) {
		return ""
	}
	name := strings.ToLower(strings.TrimRight(string(buf[:n]), "\x00"))
	if app := terminalAgent(name); app != "" {
		return app
	}
	for _, app := range []string{"codex", "claude", "opencode", "k9s", "cowork"} {
		if name == app || strings.HasPrefix(name, app+"-") {
			return app
		}
	}
	return ""
}
