package main

type Load struct {
	CPU    float64 `json:"cpu"`
	Memory float64 `json:"memory"`
	Total  float64 `json:"total"`
}

type counter struct{ total, idle uint64 }

// A first reading needs a second sample before CPU utilisation is known.
func (c *counter) sample(total, idle, used, capacity uint64) Load {
	value := Load{CPU: -1, Memory: -1}
	if capacity > 0 && used <= capacity {
		value.Memory = 100 * float64(used) / float64(capacity)
		value.Total = float64(capacity) / (1 << 30)
	}
	if c.total > 0 && total > c.total && idle >= c.idle && idle-c.idle <= total-c.total {
		value.CPU = 100 * (1 - float64(idle-c.idle)/float64(total-c.total))
	}
	c.total, c.idle = total, idle
	return value
}

// Read system totals only. No process names, arguments or file paths.
func (c *Console) Load() Load {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.meter.sample(systemTotals())
}
