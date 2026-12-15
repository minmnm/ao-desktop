package main

import (
	"errors"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"unicode"
)

type scriptPlan struct {
	bin  string
	args []string
	dir  string
}

var errScript = errors.New("실행할 수 없는 경로입니다. 명령어나 옵션 없이 스크립트 파일의 전체 경로를 확인하세요.")

func safeScriptPath(file string) bool {
	if file == "" || len(file) > 4096 || strings.TrimSpace(file) != file {
		return false
	}
	for _, r := range file {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || r == '\u2028' || r == '\u2029' {
			return false
		}
	}
	return true
}

// WSL paths are POSIX paths in the default distribution. Never pass them to
// Windows file APIs, cmd.exe or bash -c. No profile or saved terminal is reused.
func wslScriptPlan(system, home, file string) (scriptPlan, error) {
	if !safeScriptPath(file) || !path.IsAbs(file) || path.Clean(file) != file || path.Ext(file) != ".sh" || strings.Contains(file, "\\") {
		return scriptPlan{}, errScript
	}
	return scriptPlan{filepath.Join(system, "wsl.exe"), []string{"--cd", path.Dir(file), "--exec", "/bin/bash", "--", file}, home}, nil
}

func localScriptPlan(platform, system, file string) (scriptPlan, error) {
	if !safeScriptPath(file) || !filepath.IsAbs(file) || filepath.Clean(file) != file {
		return scriptPlan{}, errScript
	}
	plan := scriptPlan{dir: filepath.Dir(file)}
	if platform == "windows" {
		// Refuse UNC/device paths, alternate data streams and cmd metacharacters.
		if len(filepath.VolumeName(file)) != 2 || strings.ContainsAny(file[2:], ":\"<>|*?") {
			return scriptPlan{}, errScript
		}
		switch strings.ToLower(filepath.Ext(file)) {
		case ".ps1":
			plan.bin = filepath.Join(system, "WindowsPowerShell", "v1.0", "powershell.exe")
			plan.args = []string{"-NoLogo", "-NoProfile", "-File", file}
		case ".cmd", ".bat":
			if strings.ContainsAny(file, "%&^!()") {
				return scriptPlan{}, errScript
			}
			plan.bin = filepath.Join(system, "cmd.exe")
			plan.args = []string{"/d", "/v:off", "/c", "call", file}
		default:
			return scriptPlan{}, errScript
		}
	} else {
		if filepath.Ext(file) != ".sh" {
			return scriptPlan{}, errScript
		}
		plan.bin = "/bin/bash"
		plan.args = []string{"--", file}
	}
	info, err := os.Lstat(file)
	if err != nil || !info.Mode().IsRegular() {
		return scriptPlan{}, errors.New("스크립트 파일을 찾지 못했습니다. 일반 파일의 전체 경로를 확인하세요.")
	}
	return plan, nil
}

func (c *Console) ChooseScript() (string, error) {
	if c.chooseScript == nil {
		return "", errScript
	}
	return c.chooseScript()
}

// The explicit Run action is the only caller. Opening or restoring a workspace
// never supplies a plan to Start.
func (c *Console) StartScript(id string, cols, rows int, mode, file string) error {
	var plan scriptPlan
	var err error
	system := filepath.Join(os.Getenv("SystemRoot"), "System32")
	if runtime.GOOS == "windows" && !filepath.IsAbs(system) {
		return errScript
	}
	switch mode {
	case "local":
		plan, err = localScriptPlan(runtime.GOOS, system, file)
	case "wsl":
		if runtime.GOOS != "windows" {
			return errScript
		}
		home, e := os.UserHomeDir()
		if e != nil {
			return e
		}
		plan, err = wslScriptPlan(system, home, file)
	default:
		return errScript
	}
	if err != nil {
		return err
	}
	return c.startPTY(id, cols, rows, &plan)
}
