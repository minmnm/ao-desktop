package main

import "golang.org/x/sys/unix"

// A closed CLI must never turn a chat message into a shell command.
func chatTarget(s *session) int {
	group, err := unix.IoctlGetInt(int(s.dev.Fd()), unix.TIOCGPGRP)
	if err != nil || group <= 0 || group == s.cmd.Process.Pid {
		return 0
	}
	return group
}
