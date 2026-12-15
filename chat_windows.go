package main

import (
	"strings"
	"syscall"
	"unsafe"
)

// A Windows shell can outlive the CLI. Limit chat input to the running
// CLI under this shell, including CMD / PowerShell wrappers. No arguments.
func childAgent(s *session) (int, string) {
	h, err := syscall.CreateToolhelp32Snapshot(syscall.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return 0, ""
	}
	defer syscall.CloseHandle(h)
	var entry syscall.ProcessEntry32
	entry.Size = uint32(unsafe.Sizeof(entry))
	var tree []terminalProcess
	for err = syscall.Process32First(h, &entry); err == nil; err = syscall.Process32Next(h, &entry) {
		name := strings.TrimSuffix(strings.ToLower(syscall.UTF16ToString(entry.ExeFile[:])), ".exe")
		if s.link == nil || s.link.relayPID != int(entry.ProcessID) {
			tree = append(tree, terminalProcess{int(entry.ProcessID), int(entry.ParentProcessID), name})
		}
	}
	if err != syscall.ERROR_NO_MORE_FILES {
		return 0, ""
	}
	if s.link != nil {
		return terminalChild(s.link.host, tree)
	}
	return terminalChild(s.cmd.Process.Pid, tree)
}
func chatTarget(s *session) int {
	pid, app := childAgent(s)
	pid, _ = localTarget(pid, app)
	return pid
}
func (c *Console) Agent(id string) string {
	if s := c.get(id); s != nil {
		_, app := childAgent(s)
		if !strings.HasPrefix(app, "@") {
			return app
		}
	}
	return ""
}

// PID and transport must still belong to the same shell before both writes.
func (c *Console) RemoteTarget(id string) string {
	if s := c.get(id); s != nil {
		return remoteIdentity(childAgent(s))
	}
	return ""
}
func (c *Console) RemoteInput(id, target, tool, message string, bracketed bool) error {
	s := c.get(id)
	if s == nil {
		return errClosed
	}
	return s.remote.step(s.dev, func() string {
		if c.get(id) != s {
			return ""
		}
		return remoteIdentity(childAgent(s))
	}, target, tool, message, bracketed)
}
