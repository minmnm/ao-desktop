package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

// A thread belongs to one AO tab. Never select a provider's global 'last' session.
type agentThread struct {
	wsl                    *wslTarget
	tool, exe, dir, thread string
	cancel                 context.CancelFunc
}

var threadID = regexp.MustCompile("^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$")

type TurnOptions struct {
	Model  string `json:"model"`
	Effort string `json:"effort"`
	Auto   bool   `json:"auto"`
}

var modelID = regexp.MustCompile("^[A-Za-z0-9][A-Za-z0-9_./:@+~-]{0,179}$")
var variantID = regexp.MustCompile("^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$")

func agentArgs(tool, thread string, opt TurnOptions) ([]string, error) {
	if thread != "" && !threadID.MatchString(thread) {
		return nil, errors.New("잘못된 세션 번호")
	}
	if opt.Model != "" && (!modelID.MatchString(opt.Model) || tool == "opencode" && !strings.Contains(opt.Model, "/")) {
		return nil, errors.New("모델 이름을 확인하세요. OpenCode는 제공자/모델 형식입니다.")
	}
	if opt.Effort != "" && !variantID.MatchString(opt.Effort) {
		return nil, errors.New("추론 단계를 확인하세요")
	}
	var args []string
	switch tool {
	case "claude":
		mode := "plan"
		if opt.Auto {
			mode = "acceptEdits"
		}
		args = []string{"-p", "--output-format", "json", "--permission-mode", mode}
		if opt.Effort != "" {
			args = append(args, "--effort", opt.Effort)
		}
		if thread != "" {
			args = append(args, "--resume", thread)
		}
	case "codex":
		args = []string{"exec", "--json"}
		if opt.Auto {
			args = append(args, "--approve-for-me")
		} else {
			args = append(args, "--sandbox", "read-only")
		}
		if opt.Effort != "" {
			args = append(args, "-c", "model_reasoning_effort=\""+opt.Effort+"\"")
		}
	case "pi":
		args = []string{"--mode", "json"}
		if !opt.Auto {
			args = append(args, "--no-tools")
		}
		if opt.Effort != "" {
			args = append(args, "--thinking", opt.Effort)
		}
		if thread != "" {
			args = append(args, "--session", thread)
		}
	case "opencode":
		mode := "plan"
		if opt.Auto {
			mode = "build"
		}
		args = []string{"run", "--format", "json", "--agent", mode}
		if opt.Effort != "" {
			args = append(args, "--variant", opt.Effort)
		}
		if thread != "" {
			args = append(args, "--session", thread)
		}
	default:
		return nil, errors.New("지원되지 않는 대화 도구입니다")
	}
	if opt.Model != "" {
		args = append(args, "--model", opt.Model)
	}
	if tool == "codex" {
		if thread != "" {
			args = append(args, "resume", thread)
		}
		args = append(args, "-")
	}
	return args, nil
}

func localTool(name string) (string, error) {
	if name == "pi" {
		return "", errors.New("Pi 에이전트 대화는 WSL에서 열어 주세요.")
	}
	if _, err := agentArgs(name, "", TurnOptions{}); err != nil {
		return "", err
	}
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	if exe, err := exec.LookPath(name); err == nil && filepath.IsAbs(exe) {
		return exe, nil
	}
	home, _ := os.UserHomeDir()
	dirs := []string{filepath.Join(home, ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"}
	if name == "opencode" || name == "opencode.exe" {
		dirs = append(dirs, filepath.Join(home, ".opencode", "bin"))
	}
	for _, dir := range dirs {
		if !filepath.IsAbs(dir) {
			continue
		}
		if exe, err := exec.LookPath(filepath.Join(dir, name)); err == nil {
			return exe, nil
		}
	}
	return "", errors.New("실행 파일을 찾지 못했습니다. 설치된 CLI 경로를 확인하세요.")
}

// Check the same allow-listed executable as OpenAgent without starting it.
func (c *Console) HasAgent(tool string) bool {
	_, err := localTool(tool)
	return err == nil
}

func (c *Console) OpenAgent(id, tool string) (string, error) {
	if len(id) != 5 || !strings.HasPrefix(id, "term") || id[4] < '1' || id[4] > '6' || c.chooseDir == nil {
		return "", errClosed
	}
	exe, err := localTool(tool)
	if err != nil {
		return "", err
	}
	dir, err := c.chooseDir()
	if err != nil || dir == "" {
		return "", err
	}
	if !filepath.IsAbs(dir) {
		return "", errors.New("작업 폴더를 확인하세요")
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.slots[id] != nil || c.threads[id] != nil {
		return "", errClosed
	}
	c.threads[id] = &agentThread{tool: tool, exe: exe, dir: dir}
	return filepath.Base(dir), nil
}

// Pi emits deltas, completed messages and an agent_end snapshot. Only the
// completed assistant text is a reply. System and tool content may be strings.
func parsePiReply(dec *json.Decoder, failure error) (string, string, error) {
	var id, text string
	var ended bool
	for {
		var e struct {
			Type, ID string
			Message  struct {
				Role, StopReason string
				Content          json.RawMessage
			}
		}
		err := dec.Decode(&e)
		if err == io.EOF {
			break
		}
		if err != nil {
			return "", "", failure
		}
		switch e.Type {
		case "session":
			if !threadID.MatchString(e.ID) || id != "" && id != e.ID {
				return "", "", failure
			}
			id = e.ID
		case "agent_start":
			ended = false
			text = ""
		case "message_end":
			if e.Message.Role != "assistant" {
				continue
			}
			text = ""
			if e.Message.StopReason != "stop" {
				continue
			}
			var parts []struct{ Type, Text string }
			if json.Unmarshal(e.Message.Content, &parts) != nil {
				return "", "", failure
			}
			var body []string
			for _, part := range parts {
				if part.Type == "text" {
					body = append(body, part.Text)
				}
			}
			text = strings.TrimSpace(strings.Join(body, "\n\n"))
		case "agent_end":
			ended = true
		case "error":
			return "", "", failure
		}
	}
	if !ended || text == "" || len(text) > 2<<20 || id == "" {
		return "", "", failure
	}
	return text, id, nil
}

func parseReply(r io.Reader, tool string) (string, string, error) {
	var thread string
	var answers []string
	failure := errors.New("응답을 받지 못했습니다. CLI 로그인, 모델·추론 설정과 폴더 권한을 확인하세요.")
	dec := json.NewDecoder(bufio.NewReader(io.LimitReader(r, 16<<20)))
	if tool == "pi" {
		return parsePiReply(dec, failure)
	}
	complete := false
	for {
		var event struct {
			Type        string
			Session     string `json:"session_id"`
			Thread      string `json:"thread_id"`
			Result      string
			Failed      bool `json:"is_error"`
			Item        struct{ Type, Text string }
			OpenSession string `json:"sessionID"`
			Part        struct{ Type, Text, Reason string }
		}
		err := dec.Decode(&event)
		if err == io.EOF {
			break
		}
		if err != nil {
			return "", "", failure
		}
		if tool == "claude" {
			if event.Type == "result" && !event.Failed {
				thread = event.Session
				answers = []string{event.Result}
				complete = true
			}
			continue
		}
		if tool == "opencode" {
			if event.Type == "error" {
				return "", "", failure
			}
			if event.OpenSession != "" {
				if thread != "" && thread != event.OpenSession {
					return "", "", failure
				}
				thread = event.OpenSession
			}
			switch event.Type {
			case "step_start":
				complete = false
			case "text":
				if event.Part.Type == "text" {
					answers = append(answers, event.Part.Text)
				}
			case "step_finish":
				complete = event.Part.Reason == "stop"
			}
			continue
		}
		switch event.Type {
		case "thread.started":
			thread = event.Thread
		case "item.completed":
			if event.Item.Type == "agent_message" {
				answers = append(answers, event.Item.Text)
			}
		case "turn.completed":
			complete = true
		case "turn.failed":
			return "", "", failure
		}
	}
	text := strings.TrimSpace(strings.Join(answers, "\n\n"))
	if !complete || text == "" || len(text) > 2<<20 {
		return "", "", failure
	}
	return text, thread, nil
}

func (c *Console) AgentTurn(id, text string, opt TurnOptions) (string, error) {
	if strings.TrimSpace(text) == "" || len(text) > 65536 {
		return "", errors.New("입력 길이를 확인하세요")
	}
	c.mu.Lock()
	t := c.threads[id]
	if t == nil || c.closed || t.cancel != nil {
		c.mu.Unlock()
		return "", errClosed
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	t.cancel = cancel
	previous := t.thread
	c.mu.Unlock()
	defer func() { cancel(); c.mu.Lock(); t.cancel = nil; c.mu.Unlock() }()
	args, err := agentArgs(t.tool, previous, opt)
	if err != nil {
		return "", err
	}
	if t.wsl != nil {
		args = t.wsl.command(args)
	}
	cmd := exec.CommandContext(ctx, t.exe, args...)
	if t.wsl != nil {
		prepareWSLProcess(cmd)
	}
	cmd.Dir = t.dir
	cmd.Stdin = strings.NewReader(text + "\n")
	cmd.Env = append(os.Environ(), "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1", "NO_COLOR=1")
	if t.tool == "opencode" {
		cmd.Env = append(cmd.Env, "OPENCODE_DISABLE_AUTOUPDATE=1", "OPENCODE_DISABLE_SHARE=1", "OPENCODE_DISABLE_MODELS_FETCH=1")
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return "", err
	}
	if err = cmd.Start(); err != nil {
		return "", errors.New("CLI를 시작하지 못했습니다")
	}
	var events io.Reader = stdout
	if t.wsl != nil {
		// CLI wrappers can print a startup notice before JSON lines. Only
		// discard plain preamble lines, never ignore malformed event data.
		events, err = wslEvents(stdout)
		if err != nil {
			cancel()
			stdout.Close()
			cmd.Wait()
			return "", err
		}
	}
	answer, thread, readErr := parseReply(events, t.tool)
	if readErr != nil {
		cancel()
		stdout.Close()
	}
	err = cmd.Wait()
	if readErr != nil {
		if t.wsl != nil {
			return "", errors.New("에이전트 응답 미완료 · CLI에서 최종 답변을 확인하지 못했습니다. WSL의 모델과 로그인 설정을 확인하세요.")
		}
		return "", readErr
	}
	if err != nil {
		return "", errors.New("CLI가 응답을 마치지 못했습니다")
	}
	if thread == "" {
		thread = previous
	}
	if !threadID.MatchString(thread) || t.wsl != nil && previous != "" && previous != thread {
		return "", errors.New("대화 세션을 확인하지 못했습니다")
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.threads[id] != t {
		return "", errClosed
	}
	t.thread = thread
	return answer, nil
}

func wslEvents(stream io.Reader) (io.Reader, error) {
	r := bufio.NewReaderSize(stream, 64<<10)
	for skipped := 0; skipped < 64<<10; {
		c, err := r.ReadByte()
		if err != nil {
			break
		}
		skipped++
		if c == '{' {
			if err := r.UnreadByte(); err != nil {
				return nil, err
			}
			return r, nil
		}
		if c == ' ' || c == '\t' || c == '\r' || c == '\n' {
			continue
		}
		if c == 0xef {
			if p, err := r.Peek(2); err == nil && p[0] == 0xbb && p[1] == 0xbf {
				r.Discard(2)
				skipped += 2
				continue
			}
		}
		line, err := r.ReadSlice('\n')
		if err != nil {
			break
		}
		skipped += len(line)
	}
	return nil, errors.New("에이전트 출력 없음 · CLI의 JSON 응답을 받지 못했습니다. ‘CLI 확인’과 WSL의 로그인·모델 설정을 확인하세요.")
}
