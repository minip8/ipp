// For MinGW, which has none. The driver only reports memory with it, and that is not read here.
#pragma once
struct rusage {
    long ru_maxrss;
};
enum { RUSAGE_SELF };
inline int getrusage(int, rusage*) { return 0; }
