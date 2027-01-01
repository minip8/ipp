#include <bits/stdc++.h>
using namespace std;

class Pages {
    long long offsetMask;
    int shift;

public:
    Pages(long long pageSize) : offsetMask(pageSize - 1), shift(__builtin_ctzll(pageSize)) {}

    bool samePage(long long a, long long b) { return ((a ^ b) & ~offsetMask) == 0; }

    long long pagesTouched(long long address, long long bytes) {
        return ((address + bytes - 1) >> shift) - (address >> shift) + 1;
    }
};
