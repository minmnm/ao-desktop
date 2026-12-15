package main

import (
	"golang.org/x/sys/windows"
	"strings"
	"time"
	"unsafe"
)

var readWorkingSet = kernel.NewProc("K32GetProcessMemoryInfo")

func processReading(handle windows.Handle, pid uint32, out map[processKey]processUsage) bool {
	var created, exit, kernelTime, userTime windows.Filetime
	if windows.GetProcessTimes(handle, &created, &exit, &kernelTime, &userTime) != nil {
		return false
	}
	var counters struct {
		Size, Faults     uint32
		Peak, WorkingSet uintptr
		Other            [6]uintptr
	}
	counters.Size = uint32(unsafe.Sizeof(counters))
	if ok, _, _ := readWorkingSet.Call(uintptr(handle), uintptr(unsafe.Pointer(&counters)), uintptr(counters.Size)); ok == 0 {
		return false
	}
	ticks := func(t windows.Filetime) uint64 { return uint64(t.HighDateTime)<<32 | uint64(t.LowDateTime) }
	out[processKey{pid, ticks(created)}] = processUsage{time.Duration(ticks(kernelTime)+ticks(userTime)) * 100 * time.Nanosecond, uint64(counters.WorkingSet)}
	return true
}

func appReadings() (map[processKey]processUsage, bool, bool) {
	out := map[processKey]processUsage{}
	root := windows.GetCurrentProcessId()
	partial := !processReading(windows.CurrentProcess(), root, out)
	h, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return out, false, true
	}
	defer windows.CloseHandle(h)
	var e windows.ProcessEntry32
	e.Size = uint32(unsafe.Sizeof(e))
	parents := map[uint32]uint32{}
	for err = windows.Process32First(h, &e); err == nil; err = windows.Process32Next(h, &e) {
		if strings.EqualFold(windows.UTF16ToString(e.ExeFile[:]), "msedgewebview2.exe") {
			parents[e.ProcessID] = e.ParentProcessID
		}
	}
	if err != windows.ERROR_NO_MORE_FILES {
		return out, false, true
	}
	web := false
	for _, pid := range webChildren(root, parents) {
		handle, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
		if err != nil {
			partial = true
			continue
		}
		ok := processReading(handle, pid, out)
		windows.CloseHandle(handle)
		if ok {
			web = true
		} else {
			partial = true
		}
	}
	return out, web, partial
}
