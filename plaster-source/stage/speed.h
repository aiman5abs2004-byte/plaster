// speed.h : a program without a window is moved to the few small cores of the processor after some seconds. This one asks for all of them, and
// lets everything else on the computer go first.
#pragma once
#include <windows.h>
inline void allCores() { PROCESS_POWER_THROTTLING_STATE s{}; s.Version = PROCESS_POWER_THROTTLING_CURRENT_VERSION; s.ControlMask = PROCESS_POWER_THROTTLING_EXECUTION_SPEED; s.StateMask = 0; SetProcessInformation(GetCurrentProcess(), ProcessPowerThrottling, &s, sizeof s); SetPriorityClass(GetCurrentProcess(), BELOW_NORMAL_PRIORITY_CLASS); }
