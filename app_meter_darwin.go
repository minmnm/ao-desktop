package main

/*
#include <mach/mach.h>
#include <sys/resource.h>
static int aoSelf(unsigned long long *us, unsigned long long *rss){
 struct rusage r;
 mach_task_basic_info_data_t info;
 mach_msg_type_number_t count=MACH_TASK_BASIC_INFO_COUNT;
 if(getrusage(RUSAGE_SELF,&r)!=0 || task_info(mach_task_self(),MACH_TASK_BASIC_INFO,(task_info_t)&info,&count)!=KERN_SUCCESS)return 0;
 *us=1000000ULL*(r.ru_utime.tv_sec+r.ru_stime.tv_sec)+r.ru_utime.tv_usec+r.ru_stime.tv_usec;
 *rss=info.resident_size;
 return 1;
}
*/
import "C"
import "time"

func appReadings() (map[processKey]processUsage, bool, bool) {
	var us, rss C.ulonglong
	if C.aoSelf(&us, &rss) == 0 {
		return nil, false, true
	}
	return map[processKey]processUsage{{}: {time.Duration(us) * time.Microsecond, uint64(rss)}}, false, false
}
