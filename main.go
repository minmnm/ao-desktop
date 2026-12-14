package main

import (
	"context"
	"embed"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/runtime"
	"io/fs"
	"log"
	goruntime "runtime"
)

//go:embed web
var web embed.FS

func main() {
	if runTerminalHost() {
		return
	}
	assets, err := fs.Sub(web, "web")
	if err != nil {
		log.Fatal(err)
	}
	console := newConsole()
	updates := newUpdater()
	err = wails.Run(&options.App{
		Title: "AO 0.20.2 · 로컬 작업 공간", Width: 1480, Height: 950, MinWidth: 920, MinHeight: 660,
		Frameless:        goruntime.GOOS == "windows",
		BackgroundColour: options.NewRGB(35, 39, 46),
		AssetServer:      &assetserver.Options{Assets: assets},
		Bind:             []interface{}{console, updates},
		OnStartup: func(ctx context.Context) {
			updates.quit = func() { runtime.Quit(ctx) }
			console.chooseDir = func() (string, error) {
				return runtime.OpenDirectoryDialog(ctx, runtime.OpenDialogOptions{Title: "에이전트가 사용할 신뢰하는 작업 폴더 선택"})
			}
		},
		OnBeforeClose: func(ctx context.Context) bool {
			if !console.needsClosePrompt() || updates.restarting() {
				return false
			}
			v, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
				Type: runtime.QuestionDialog, Title: "AO", Message: "일반 터미널과 에이전트 대화는 종료됩니다. 작업 유지 탭의 WSL은 계속 실행됩니다. AO를 닫을까요?",
				Buttons: []string{"Yes", "No"}, DefaultButton: "No", CancelButton: "No"})
			return err != nil || v != "Yes"
		},
		OnShutdown: func(context.Context) { updates.shutdown(); console.shutdown() },
	})
	if err != nil {
		log.Fatal(err)
	}
	if err := updates.relaunch(); err != nil {
		log.Print(err)
	}
}
