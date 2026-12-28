#include "AEConfig.h"

#ifdef AE_OS_MAC
#include "AE_General.r"
#endif

resource 'PiPL' (16000) {
    {
        Kind { AEGP },
        Name { "AExtendedScript" },
        Category { "General Plugin" },
        Version { 65536 },
#ifdef AE_OS_MAC
        CodeMacARM64 { "EntryPointFunc" },
#else
        CodeWin64X86 { "EntryPointFunc" },
#endif
    }
};
