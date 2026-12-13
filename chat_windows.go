package main

import (
	"strings"
	"syscall"
	"unsafe"
)

// A Windows shell can outlive the CLI. Limit chat input to the running
// direct CLI child (including Node-based launchers); never inspect arguments.
func childAgent(s *session) (int, string) {
	h, err := syscall.CreateToolhelp32Snapshot(syscall.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return 0, ""
	}
	defer syscall.CloseHandle(h)
	var entry syscall.ProcessEntry32
	entry.Size = uint32(unsafe.Sizeof(entry))
	for err = syscall.Process32First(h, &entry); err == nil; err = syscall.Process32Next(h, &entry) {
		if entry.ParentProcessID != uint32(s.cmd.Process.Pid) {
			continue
		}
		name := strings.TrimSuffix(strings.ToLower(syscall.UTF16ToString(entry.ExeFile[:])), ".exe")
		switch name {
		case "codex", "claude", "opencode", "cowork", "k9s":
			return int(entry.ProcessID), name
		case "node", "bun":
			return int(entry.ProcessID), ""
		}
	}
	return 0, ""
}
func chatTarget(s *session) int {
	pid, app := childAgent(s)
	if app == "k9s" {
		return 0
	}
	return pid
}
func (c *Console) Agent(id string) string {
	if s := c.get(id); s != nil {
		_, app := childAgent(s)
		return app
	}
	return ""
}
