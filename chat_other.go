//go:build !darwin && !windows

package main

// ConPTY has no Unix-style foreground group. The UI also requires a visible AI prompt.
func chatTarget(s *session) int { return s.cmd.Process.Pid }

func (c *Console) Agent(id string) string { return "" }
