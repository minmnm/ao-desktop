package main

import (
	"os/exec"
	"path/filepath"
	"syscall"

	"golang.org/x/sys/windows"
)

func prepareWSLProcess(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
}

func (c *Console) OpenWSLAgent(id, tool, distro, dir, bin string) (string, error) {
	system, err := windows.GetSystemDirectory()
	if err != nil {
		return "", errWSLConnection
	}
	return c.openWSLAgent(id, filepath.Join(system, "wsl.exe"), tool, distro, dir, bin)
}
