package main

import (
	"runtime"
	"testing"
	"time"
)

func TestAppMeter(t *testing.T) {
	var c appCounter
	now := time.Now()
	a, b := processKey{1, 3}, processKey{2, 4}
	rows := map[processKey]processUsage{a: {time.Second, 10 << 20}, b: {time.Second, 20 << 20}}
	if v := c.sample(now, 4, rows); v.CPU != -1 || v.MiB != 30 {
		t.Fatal(v)
	}
	rows = map[processKey]processUsage{a: {1500 * time.Millisecond, 11 << 20}, {2, 5}: {99 * time.Second, 20 << 20}}
	if v := c.sample(now.Add(time.Second), 4, rows); v.CPU != 12.5 || v.MiB != 31 {
		t.Fatal(v)
	}
	if v := c.sample(now.Add(time.Hour), 4, rows); v.CPU != -1 {
		t.Fatal(v)
	}
	if v := c.sample(now.Add(time.Hour+time.Second), 4, nil); v.MiB != -1 || v.CPU != -1 {
		t.Fatal(v)
	}
	chain := webChildren(7, map[uint32]uint32{9: 7, 11: 9, 12: 10, 3: 4, 4: 3})
	if len(chain) != 2 || chain[0] != 9 || chain[1] != 11 {
		t.Fatal(chain)
	}
	if runtime.GOOS == "darwin" || runtime.GOOS == "windows" {
		app := newConsole()
		if v := app.AppLoad(); v.MiB <= 0 || v.CPU != -1 {
			t.Fatal(v)
		}
		time.Sleep(20 * time.Millisecond)
		if v := app.AppLoad(); v.CPU < 0 || v.CPU > 100 {
			t.Fatal(v)
		}
	}
}
