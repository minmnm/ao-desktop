package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os/exec"
	"strings"
	"time"
)

type OpenCodeSession struct {
	ID      string `json:"id"`
	Title   string `json:"title"`
	Updated int64  `json:"updated"`
}
type HistoryTurn struct {
	Me   bool   `json:"me"`
	Text string `json:"text"`
}
type OpenCodeHistory struct {
	Turns     []HistoryTurn `json:"turns"`
	Truncated bool          `json:"truncated"`
}

var errHistory = errors.New("OpenCode 기록을 읽지 못했습니다. session list와 export 지원 여부를 확인하세요.")
var errWrongSession = errors.New("선택한 폴더와 대화가 일치하지 않습니다. 목록을 다시 열어 주세요.")

func validOpenID(id string) bool {
	return strings.HasPrefix(id, "ses_") && len(id) > 4 && threadID.MatchString(id)
}

// No shell interpolation, prompt, or export file. Bound even tool-heavy
// sessions and keep CLI errors (which may contain private data) out of the UI.
func readHistory(ctx context.Context, wsl string, target *wslTarget, dst any, args ...string) error {
	cmd := exec.CommandContext(ctx, wsl, target.command(args)...)
	prepareWSLProcess(cmd)
	pipe, err := cmd.StdoutPipe()
	if err != nil {
		return errHistory
	}
	if err = cmd.Start(); err != nil {
		return errHistory
	}
	const limit = 16 << 20
	data, err := io.ReadAll(io.LimitReader(pipe, limit+1))
	pipe.Close()
	if len(data) > limit {
		cmd.Process.Kill()
		cmd.Wait()
		return errors.New("기록이 16 MB를 넘습니다. 터미널에서 계속하거나 새 대화를 열어 주세요.")
	}
	if cmd.Wait() != nil || err != nil {
		return errHistory
	}
	// WSL may prepend a startup notice on its own line.
	data = bytes.TrimSpace(bytes.TrimPrefix(data, []byte{0xef, 0xbb, 0xbf}))
	for len(data) > 0 && data[0] != '[' && data[0] != '{' {
		_, data, _ = bytes.Cut(data, []byte("\n"))
		data = bytes.TrimSpace(data)
	}
	if json.Unmarshal(data, dst) != nil {
		return errHistory
	}
	return nil
}

func listOpenCodeSessions(wsl, distro, dir, bin string) ([]OpenCodeSession, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	target, err := resolveWSLTool(ctx, wsl, "opencode", distro, dir, bin)
	if err != nil {
		return nil, err
	}
	var entries []struct {
		OpenCodeSession
		Directory string
	}
	if err = readHistory(ctx, wsl, target, &entries, "session", "list", "--format", "json", "--max-count", "100"); err != nil {
		return nil, err
	}
	out := []OpenCodeSession{}
	for _, e := range entries {
		if e.Directory == target.dir && validOpenID(e.ID) {
			title := []rune(strings.Join(strings.Fields(e.Title), " "))
			if len(title) > 120 {
				title = title[:120]
			}
			e.Title = string(title)
			out = append(out, e.OpenCodeSession)
		}
	}
	return out, nil
}

type openCodeExport struct {
	Info     struct{ ID, Directory string }
	Messages []struct {
		Info struct {
			Role, SessionID, Finish string
			Time                    struct{ Completed int64 }
		}
		Parts []struct {
			Type, Text         string
			Synthetic, Ignored bool
		}
	}
}

func (d *openCodeExport) history(dir, id string) (OpenCodeHistory, error) {
	var h OpenCodeHistory
	if d.Info.ID != id || d.Info.Directory != dir {
		return h, errWrongSession
	}
	if len(d.Messages) == 0 {
		return h, errors.New("아직 대화가 없는 기록입니다.")
	}
	last := d.Messages[len(d.Messages)-1].Info
	if last.Role != "assistant" || last.Time.Completed == 0 || last.Finish == "tool-calls" {
		return h, errors.New("아직 완료된 답변이 없습니다. 터미널에서 응답이 끝난 뒤 다시 열어 주세요.")
	}
	for _, m := range d.Messages {
		if m.Info.SessionID != id {
			return OpenCodeHistory{}, errWrongSession
		}
		if m.Info.Role != "user" && m.Info.Role != "assistant" {
			continue
		}
		var parts []string
		for _, p := range m.Parts {
			if p.Type == "text" && !p.Synthetic && !p.Ignored {
				parts = append(parts, p.Text)
			}
		}
		if text := strings.TrimSpace(strings.Join(parts, "\n")); text != "" {
			h.Turns = append(h.Turns, HistoryTurn{m.Info.Role == "user", text})
		}
	}
	if len(h.Turns) == 0 {
		return h, errors.New("표시할 질문과 답변이 없는 기록입니다.")
	}
	// Keep the full context in OpenCode. Only send a bounded tail to the WebView.
	n, size := len(h.Turns), 0
	for n > 0 && len(h.Turns)-n < 100 {
		size += len(h.Turns[n-1].Text)
		if size > 512<<10 {
			break
		}
		n--
	}
	if n == len(h.Turns) {
		return OpenCodeHistory{}, errors.New("마지막 답변이 너무 깁니다. 터미널에서 확인하세요.")
	}
	h.Truncated = n > 0
	h.Turns = h.Turns[n:]
	return h, nil
}

func (c *Console) resumeOpenCodeSession(slot, wsl, distro, dir, bin, id string) (OpenCodeHistory, error) {
	var empty OpenCodeHistory
	if len(slot) != 5 || !strings.HasPrefix(slot, "term") || slot[4] < '1' || slot[4] > '6' || !validOpenID(id) {
		return empty, errWrongSession
	}
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	target, err := resolveWSLTool(ctx, wsl, "opencode", distro, dir, bin)
	if err != nil {
		return empty, err
	}
	var data openCodeExport
	if err = readHistory(ctx, wsl, target, &data, "export", id); err != nil {
		return empty, err
	}
	h, err := data.history(target.dir, id)
	if err != nil {
		return empty, err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.slots[slot] != nil || c.threads[slot] != nil {
		return empty, errClosed
	}
	for _, t := range c.threads {
		if t.wsl != nil && t.wsl.distro == target.distro && t.tool == "opencode" && t.thread == id {
			return empty, errors.New("이미 다른 AO 에이전트 탭에서 열려 있는 대화입니다.")
		}
	}
	c.threads[slot] = &agentThread{tool: "opencode", exe: wsl, wsl: target, thread: id}
	return h, nil
}
