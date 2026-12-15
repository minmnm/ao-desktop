//go:build !windows

package main

import "os/exec"

func prepareWSLProcess(*exec.Cmd) {}
