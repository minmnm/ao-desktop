package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"

	pty "github.com/aymanbagabas/go-pty"
	"golang.org/x/sys/windows"
)

// xterm needs the host ConPTY version to reconcile scrollback on resize.
func (c *Console) WindowsBuild() int {
	return int(windows.RtlGetVersion().BuildNumber)
}

const hostArg = "--ao-wsl-session"

var hostID = regexp.MustCompile("^[0-9a-f]{48}$")
var slotRE = regexp.MustCompile("^term[1-6]$")

func pipeName(id string) *uint16 {
	return windows.StringToUTF16Ptr("\\\\.\\pipe\\AO-WSL-v1-" + id)
}

// This mode has no WebView, network listener or update timer. It owns just
// one ConPTY for the lifetime of its WSL login, including while detached.
func runTerminalHost() bool {
	if len(os.Args) < 2 || os.Args[1] != hostArg {
		return false
	}
	live := len(os.Args) == 6 && os.Args[5] == "live"
	if !live && len(os.Args) != 5 || !hostID.MatchString(os.Args[2]) {
		return true
	}
	w, _ := strconv.Atoi(os.Args[3])
	h, _ := strconv.Atoi(os.Args[4])
	if !validSize(w, h) {
		return true
	}
	user, err := windows.GetCurrentProcessToken().GetTokenUser()
	if err != nil {
		return true
	}
	sd, err := windows.SecurityDescriptorFromString("D:P(A;;GA;;;" + user.User.Sid.String() + ")")
	if err != nil {
		return true
	}
	sa := windows.SecurityAttributes{SecurityDescriptor: sd}
	sa.Length = uint32(unsafe.Sizeof(sa))
	handle, err := windows.CreateNamedPipe(pipeName(os.Args[2]), windows.PIPE_ACCESS_DUPLEX|windows.FILE_FLAG_FIRST_PIPE_INSTANCE, windows.PIPE_REJECT_REMOTE_CLIENTS|windows.PIPE_TYPE_BYTE, 1, 65536, 65536, 0, &sa)
	if err != nil {
		return true
	}
	file := os.NewFile(uintptr(handle), "AO session")
	defer file.Close()
	first := time.AfterFunc(15*time.Second, func() { os.Exit(1) })
	connect := func() bool {
		for {
			e := windows.ConnectNamedPipe(handle, nil)
			if e != windows.ERROR_NO_DATA {
				return e == nil || e == windows.ERROR_PIPE_CONNECTED
			}
			// The client disconnected before ConnectNamedPipe returned.
			if windows.DisconnectNamedPipe(handle) != nil {
				return false
			}
		}
	}
	if !connect() {
		return true
	}
	dev, err := pty.New()
	if err != nil {
		return true
	}
	if dev.Resize(w, h) != nil {
		return true
	}
	wsl := filepath.Join(os.Getenv("SystemRoot"), "System32", "wsl.exe")
	args := []string{"--cd", "~"}
	b := newTerminalBuffer()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if live {
		relay, e := startLive(ctx, wsl)
		if e != nil {
			return true
		}
		b.relay = relay
		args = append(args, "--exec", "/bin/sh", relay.dir+"/start.sh", relay.dir)
	}
	cmd := dev.Command(wsl, args...)
	interactiveEnv(cmd, true)
	if cmd.Start() != nil {
		return true
	}
	first.Stop()
	go func() { cmd.Wait(); os.Exit(0) }()
	go func() {
		buf := make([]byte, 16384)
		for {
			n, e := dev.Read(buf)
			if n > 0 {
				b.add(buf[:n])
			}
			if e != nil {
				return
			}
		}
	}()
	for {
		if serveTerminal(file, dev, b) {
			cmd.Process.Kill()
			return true
		}
		if windows.DisconnectNamedPipe(handle) != nil || !connect() {
			cmd.Process.Kill()
			return true
		}
	}
}

type RetainedSession struct {
	Ticket string `json:"ticket"`
	Replay string `json:"replay"`
}

func dialHost(ticket string, wait time.Duration) (*terminalLink, error) {
	s, id, _ := strings.Cut(ticket, ":")
	pid, err := strconv.ParseUint(s, 10, 32)
	if err != nil || pid == 0 || !hostID.MatchString(id) {
		return nil, errClosed
	}
	deadline := time.Now().Add(wait)
	for {
		h, e := windows.CreateFile(pipeName(id), windows.GENERIC_READ|windows.GENERIC_WRITE, 0, nil, windows.OPEN_EXISTING, windows.SECURITY_SQOS_PRESENT|windows.SECURITY_IDENTIFICATION, 0)
		if e == nil {
			var peer uint32
			if windows.GetNamedPipeServerProcessId(h, &peer) != nil || peer != uint32(pid) {
				windows.CloseHandle(h)
				return nil, errClosed
			}
			return &terminalLink{wake: make(chan struct{}, 1), host: int(peer), pipe: os.NewFile(uintptr(h), "AO session")}, nil
		}
		if e == windows.ERROR_PIPE_BUSY {
			if time.Now().Before(deadline) {
				time.Sleep(40 * time.Millisecond)
				continue
			}
			return nil, errors.New("다른 AO 창에서 사용 중인 WSL입니다.")
		}
		if e != windows.ERROR_FILE_NOT_FOUND || time.Now().After(deadline) {
			return nil, errClosed
		}
		time.Sleep(40 * time.Millisecond)
	}
}
func (c *Console) OpenWSL(slot, ticket string, w, h int) (RetainedSession, error) {
	return c.openTerminal(slot, ticket, w, h, false)
}
func (c *Console) OpenLiveWSL(slot string, w, h int) (RetainedSession, error) {
	return c.openTerminal(slot, "", w, h, true)
}
func (c *Console) openTerminal(slot, ticket string, w, h int, live bool) (RetainedSession, error) {
	var result RetainedSession
	if strings.HasPrefix(ticket, "live:") {
		live = true
		ticket = strings.TrimPrefix(ticket, "live:")
		if ticket == "" {
			return result, errClosed
		}
	}
	if !slotRE.MatchString(slot) || !validSize(w, h) {
		return result, errClosed
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.slots[slot] != nil || c.threads[slot] != nil {
		return result, errClosed
	}
	var cmd *exec.Cmd
	wait := 500 * time.Millisecond
	if ticket == "" {
		token := make([]byte, 24)
		if _, err := rand.Read(token); err != nil {
			return result, err
		}
		id := hex.EncodeToString(token)
		exe, err := os.Executable()
		if err != nil {
			return result, err
		}
		cmd = exec.Command(exe, hostArg, id, strconv.Itoa(w), strconv.Itoa(h))
		if live {
			cmd.Args = append(cmd.Args, "live")
			wait = 12 * time.Second
		}
		cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
		if err = cmd.Start(); err != nil {
			return result, errors.New("WSL 유지 프로세스를 시작할 수 없습니다.")
		}
		go cmd.Wait()
		ticket = fmt.Sprintf("%d:%s", cmd.Process.Pid, id)
		if !live {
			wait = 6 * time.Second
		}
	}
	link, err := dialHost(ticket, wait)
	if err != nil {
		return result, err
	}
	replay, err := link.call('A', dimensions(w, h))
	if err != nil {
		link.Close()
		if cmd != nil {
			cmd.Process.Kill()
		}
		if live {
			return result, errors.New("WSL 대화 연결을 시작할 수 없습니다. WSL의 /usr/bin/python3과 Bash 또는 Zsh를 확인하세요.")
		}
		return result, errors.New("WSL을 열지 못했습니다. 기본 배포판을 확인하세요.")
	}
	if live {
		pid, e := link.call('P', nil)
		if e != nil {
			link.Close()
			return result, errLive
		}
		link.relayPID, _ = strconv.Atoi(string(pid))
		link.live = true
		ticket = "live:" + ticket
	}
	s := &session{dev: link, link: link, output: make(chan []byte, 32), stop: make(chan struct{}), done: make(chan struct{})}
	c.slots[slot] = s
	go s.read()
	return RetainedSession{Ticket: ticket, Replay: base64.StdEncoding.EncodeToString(replay)}, nil
}
