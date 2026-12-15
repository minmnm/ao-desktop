package main

import (
	"syscall"
	"unsafe"
)

var kernel = syscall.NewLazyDLL("kernel32.dll")
var timesProc = kernel.NewProc("GetSystemTimes")
var memoryProc = kernel.NewProc("GlobalMemoryStatusEx")

func systemTotals() (uint64, uint64, uint64, uint64) {
	var idle, system, user uint64
	timesProc.Call(uintptr(unsafe.Pointer(&idle)), uintptr(unsafe.Pointer(&system)), uintptr(unsafe.Pointer(&user)))
	var m struct {
		Length, Load                                                     uint32
		Total, Available, Swap, FreeSwap, Virtual, FreeVirtual, Extended uint64
	}
	m.Length = uint32(unsafe.Sizeof(m))
	memoryProc.Call(uintptr(unsafe.Pointer(&m)))
	return system + user, idle, m.Total - m.Available, m.Total
}
