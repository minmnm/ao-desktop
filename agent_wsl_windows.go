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

func wslExecutable() (string, error) {
	system, err := windows.GetSystemDirectory()
	if err != nil {
		return "", errWSLConnection
	}
	return filepath.Join(system, "wsl.exe"), nil
}

func (c *Console) OpenWSLAgent(id, tool, distro, dir, bin string) (string, error) {
	wsl, err := wslExecutable()
	if err != nil {
		return "", err
	}
	return c.openWSLAgent(id, wsl, tool, distro, dir, bin)
}

func (c *Console) CheckWSLAgent(tool, distro, dir, bin string) (string, error) {
	wsl, err := wslExecutable()
	if err != nil {
		return "", err
	}
	return checkWSLTool(wsl, tool, distro, dir, bin)
}

func (c *Console) ListOpenCodeSessions(distro, dir, bin string) ([]OpenCodeSession, error) {
	wsl, err := wslExecutable()
	if err != nil {
		return nil, err
	}
	return listOpenCodeSessions(wsl, distro, dir, bin)
}

func (c *Console) ResumeOpenCodeSession(slot, distro, dir, bin, id string) (OpenCodeHistory, error) {
	wsl, err := wslExecutable()
	if err != nil {
		return OpenCodeHistory{}, err
	}
	return c.resumeOpenCodeSession(slot, wsl, distro, dir, bin, id)
}
