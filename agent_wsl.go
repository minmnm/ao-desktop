package main

import (
	"context"
	"errors"
	"os/exec"
	"path"
	"regexp"
	"strings"
	"time"
	"unicode"
)

// Resolve once, then pin the distribution, directory and executable to this
// tab. The probe is fixed stdin; paths are positional data, never shell code.
type wslTarget struct{ distro, dir, exe string }

var distroName = regexp.MustCompile("^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,127}$")
var errWSLPath = errors.New("WSL 경로는 / 또는 ~/ 로 시작해야 합니다. Windows 폴더는 /mnt/c/… 형식으로 입력하세요.")
var errWSLConnection = errors.New("WSL을 열지 못했습니다. 배포판 이름과 WSL 실행 상태를 확인하세요.")
var errWSLCLI = errors.New("WSL에서 OpenCode를 찾지 못했습니다. 고급 설정에 command -v opencode 결과의 절대 경로를 입력하세요.")

func validLinuxPath(s string) bool {
	return len(s) <= 2048 && (s == "~" || strings.HasPrefix(s, "~/") || strings.HasPrefix(s, "/")) &&
		!strings.ContainsAny(s, "\\\"") && strings.IndexFunc(s, unicode.IsControl) < 0
}

var errWSLPi = errors.New("WSL에서 Pi를 찾지 못했습니다. 고급 설정에 command -v pi 결과의 절대 경로를 입력하세요.")

const probeWSLTool = `set -eu
resolve() {
 case "$1" in
  '~') printf '%s' "$HOME";;
  '~/'*) printf '%s' "$HOME/${1#??}";;
  /*) printf '%s' "$1";;
  *) exit 11;;
 esac
}
tool=$1
shift
dir=$(resolve "$1")
if [ -n "${2:-}" ]; then
 bin=$(resolve "$2")
else
 PATH="$HOME/.local/bin:$HOME/.bun/bin:$HOME/.npm-global/bin:$PATH"
 if [ "$tool" = opencode ]; then PATH="$HOME/.opencode/bin:$PATH"; fi
 bin=$(command -v "$tool" || :)
fi
case "$bin" in /*/"$tool") ;; *) exit 12;; esac
[ -f "$bin" ] && [ -x "$bin" ] || exit 12
cd -P "$dir" 2>/dev/null || exit 11
printf '\nAO-WSL-1\n%s\n%s\n%s\n' "$WSL_DISTRO_NAME" "$PWD" "$bin"
`

func wslPrefix(distro string) []string {
	if distro == "" {
		return nil
	}
	return []string{"--distribution", distro}
}

func resolveWSLTool(ctx context.Context, wsl, tool, distro, dir, bin string) (*wslTarget, error) {
	missing := errWSLCLI
	if tool == "pi" {
		missing = errWSLPi
	} else if tool != "opencode" {
		return nil, errClosed
	}
	if distro != "" && !distroName.MatchString(distro) {
		return nil, errWSLConnection
	}
	if !validLinuxPath(dir) {
		return nil, errWSLPath
	}
	if bin != "" && (!validLinuxPath(bin) || path.Base(bin) != tool) {
		return nil, missing
	}
	args := append(wslPrefix(distro), "--cd", "~", "--exec", "/bin/sh", "-s", "--", tool, dir, bin)
	cmd := exec.CommandContext(ctx, wsl, args...)
	prepareWSLProcess(cmd)
	cmd.Stdin = strings.NewReader(probeWSLTool)
	data, err := cmd.Output()
	if err != nil {
		if cmd.ProcessState != nil {
			switch cmd.ProcessState.ExitCode() {
			case 11:
				return nil, errors.New("WSL 작업 폴더가 없거나 접근할 수 없습니다.")
			case 12:
				return nil, missing
			}
		}
		return nil, errWSLConnection
	}
	// Some Windows installations prepend a WSL startup notice.
	_, receipt, found := strings.Cut(strings.ReplaceAll(string(data), "\r\n", "\n"), "\nAO-WSL-1\n")
	if !found {
		return nil, errWSLConnection
	}
	parts := strings.Split(strings.TrimSuffix(receipt, "\n"), "\n")
	if len(parts) != 3 || !distroName.MatchString(parts[0]) || distro != "" && !strings.EqualFold(parts[0], distro) ||
		!path.IsAbs(parts[1]) || !validLinuxPath(parts[1]) || !path.IsAbs(parts[2]) || !validLinuxPath(parts[2]) || path.Base(parts[2]) != tool {
		return nil, errWSLConnection
	}
	return &wslTarget{parts[0], parts[1], parts[2]}, nil
}

func (w *wslTarget) command(args []string) []string {
	// Keep the Linux PATH for project tools and prepend the resolved bin for
	// Node-based launchers. The actual message goes only to the CLI's stdin.
	const launch = `export NO_COLOR=1 PI_SKIP_VERSION_CHECK=1 OPENCODE_DISABLE_AUTOUPDATE=1 OPENCODE_DISABLE_SHARE=1 OPENCODE_DISABLE_MODELS_FETCH=1
export PATH="${1%/*}:$PATH"
exec "$@"`
	base := append(wslPrefix(w.distro), "--cd", w.dir, "--exec", "/bin/sh", "-c", launch, "ao-agent", w.exe)
	return append(base, args...)
}

func (c *Console) openWSLAgent(id, wsl, tool, distro, dir, bin string) (string, error) {
	if len(id) != 5 || !strings.HasPrefix(id, "term") || id[4] < '1' || id[4] > '6' {
		return "", errClosed
	}
	c.mu.Lock()
	busy := c.closed || c.slots[id] != nil || c.threads[id] != nil
	c.mu.Unlock()
	if busy {
		return "", errClosed
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	target, err := resolveWSLTool(ctx, wsl, tool, distro, dir, bin)
	if err != nil {
		return "", err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.slots[id] != nil || c.threads[id] != nil {
		return "", errClosed
	}
	c.threads[id] = &agentThread{tool: tool, exe: wsl, wsl: target}
	return "WSL · " + target.distro + " · " + path.Base(target.dir), nil
}

// A user-initiated compatibility check only. Never pass a prompt, open an
// agent session, return help output or include a private path in the result.
func checkWSLTool(wsl, tool, distro, dir, bin string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	target, err := resolveWSLTool(ctx, wsl, tool, distro, dir, bin)
	if err != nil {
		return "", err
	}
	args := []string{"run", "--help"}
	flag := "--format"
	if tool == "pi" {
		args = []string{"--help"}
		flag = "--mode"
	}
	cmd := exec.CommandContext(ctx, wsl, target.command(args)...)
	prepareWSLProcess(cmd)
	var help limitedHelp
	cmd.Stdout = &help
	cmd.Stderr = &help
	if err := cmd.Run(); err != nil {
		if ctx.Err() != nil {
			return "", errors.New("CLI 확인 시간 초과 · WSL에서 도구를 실행할 수 있는지 확인하세요.")
		}
		return "", errors.New("CLI 실행 실패 · 고급 설정에서 실행 경로와 WSL의 Node.js 환경을 확인하세요.")
	}
	output := strings.ToLower(help.String())
	if !strings.Contains(output, flag) || !strings.Contains(output, "json") || !strings.Contains(output, "--session") {
		return "", errors.New("CLI는 실행되지만 도움말에서 " + flag + " json과 --session 지원을 확인하지 못했습니다.")
	}
	return "CLI 확인 완료 · JSON 응답과 대화 이어가기 지원. 모델 연결은 첫 전송 때 확인합니다.", nil
}

type limitedHelp struct{ strings.Builder }

func (h *limitedHelp) Write(p []byte) (int, error) {
	if n := min(len(p), (256<<10)-h.Len()); n > 0 {
		h.Builder.Write(p[:n])
	}
	return len(p), nil
}
