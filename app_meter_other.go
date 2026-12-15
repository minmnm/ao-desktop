//go:build !windows && !darwin

package main

func appReadings() (map[processKey]processUsage, bool, bool) { return nil, false, true }
