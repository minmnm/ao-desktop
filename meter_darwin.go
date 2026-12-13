package main

/*
#include <mach/mach.h>
#include <mach/mach_host.h>
#include <sys/sysctl.h>
static void sampleSystem(uint64_t *total,uint64_t *idle,uint64_t *used,uint64_t *ram) {
 mach_port_t host=mach_host_self();
 host_cpu_load_info_data_t cpu;
 mach_msg_type_number_t count=HOST_CPU_LOAD_INFO_COUNT;
 if(host_statistics(host,HOST_CPU_LOAD_INFO,(host_info_t)&cpu,&count)==KERN_SUCCESS){
  for(int i=0;i<CPU_STATE_MAX;i++)*total+=cpu.cpu_ticks[i];
  *idle=cpu.cpu_ticks[CPU_STATE_IDLE];
 }
 vm_statistics64_data_t vm;
 count=HOST_VM_INFO64_COUNT;
 vm_size_t size=0;
 size_t n=sizeof(*ram);
 if(host_statistics64(host,HOST_VM_INFO64,(host_info64_t)&vm,&count)==KERN_SUCCESS&&host_page_size(host,&size)==KERN_SUCCESS&&sysctlbyname("hw.memsize",ram,&n,NULL,0)==0){
  *used=((uint64_t)vm.internal_page_count+vm.wire_count+vm.compressor_page_count)*size;
 }
 mach_port_deallocate(mach_task_self(),host);
}
*/
import "C"

func systemTotals() (uint64, uint64, uint64, uint64) {
	var total, idle, used, ram C.uint64_t
	C.sampleSystem(&total, &idle, &used, &ram)
	return uint64(total), uint64(idle), uint64(used), uint64(ram)
}
