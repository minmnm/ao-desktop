package main

// Search only the terminal's own launch chain. A wrapper is not a valid
// destination after its child exits, and ambiguous jobs fail closed.
type terminalProcess struct {
	pid, parent int
	name        string
}

func terminalChild(root int, snapshot []terminalProcess) (int, string) {
	children := map[int][]terminalProcess{}
	for _, p := range snapshot {
		children[p.parent] = append(children[p.parent], p)
	}
	pid, app := 0, ""
	var walk func(int, int)
	walk = func(parent, depth int) {
		if depth > 5 || pid < 0 {
			return
		}
		for _, p := range children[parent] {
			if p.pid <= 0 || p.pid == root || pid < 0 {
				continue
			}
			switch p.name {
			case "cmd", "powershell", "pwsh":
				walk(p.pid, depth+1)
			default:
				tool := terminalAgent(p.name)
				if tool == "" && p.name != "node" && p.name != "bun" {
					continue
				}
				if pid != 0 {
					pid = -1
					return
				}
				pid, app = p.pid, tool
			}
		}
	}
	walk(root, 0)
	if pid <= 0 {
		return 0, ""
	}
	return pid, app
}
