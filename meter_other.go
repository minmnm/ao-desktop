//go:build !windows && !darwin

package main

func systemTotals() (uint64, uint64, uint64, uint64) { return 0, 0, 0, 0 }
