package main

import (
	"runtime"
	"time"
)

// AppLoad is sampled only while the monitor is open. The UI receives
// aggregate counters, never process identifiers or command lines.
type AppUsage struct {
	CPU     float64 `json:"cpu"`
	MiB     float64 `json:"mib"`
	Web     bool    `json:"web"`
	Partial bool    `json:"partial"`
}
type processKey struct {
	pid     uint32
	created uint64
}
type processUsage struct {
	cpu      time.Duration
	resident uint64
}
type appCounter struct {
	at       time.Time
	previous map[processKey]processUsage
}

func (m *appCounter) sample(now time.Time, cores int, readings map[processKey]processUsage) AppUsage {
	result := AppUsage{CPU: -1, MiB: -1}
	elapsed := now.Sub(m.at)
	var bytes uint64
	var cpu time.Duration
	matched := false
	for key, reading := range readings {
		bytes += reading.resident
		if old, ok := m.previous[key]; ok && reading.cpu >= old.cpu {
			matched = true
			cpu += reading.cpu - old.cpu
		}
	}
	if len(readings) > 0 {
		result.MiB = float64(bytes) / (1 << 20)
	}
	// Reopening the panel starts a fresh interval. Never attribute an old
	// process's ticks to a recycled PID.
	if matched && cores > 0 && elapsed > 0 && elapsed < 10*time.Second {
		result.CPU = min(100, 100*float64(cpu)/float64(elapsed)/float64(cores))
	}
	m.at, m.previous = now, readings
	return result
}
func (c *Console) AppLoad() AppUsage {
	c.appMeterMu.Lock()
	defer c.appMeterMu.Unlock()
	readings, web, partial := appReadings()
	value := c.appMeter.sample(time.Now(), runtime.NumCPU(), readings)
	value.Web, value.Partial = web, partial
	return value
}

// Walk only uninterrupted WebView2 parent chains rooted at this instance.
// In particular a browser launched from a terminal is outside the scope.
func webChildren(root uint32, parents map[uint32]uint32) []uint32 {
	children := map[uint32][]uint32{}
	for pid, parent := range parents {
		if pid != root && pid != 0 {
			children[parent] = append(children[parent], pid)
		}
	}
	queue := []uint32{root}
	for i := 0; i < len(queue); i++ {
		queue = append(queue, children[queue[i]]...)
	}
	return queue[1:]
}
