#include <bits/stdc++.h>
using namespace std;

class RoughMiddle {
    array<long long, 50> counts{};  // counts[k]: numbers from 2^k up to 2^(k+1) - 1
    long long total = 0;

public:
    void add(long long x) {
        counts[63 - __builtin_clzll(x)]++;
        total++;
    }

    long long middle() {
        if (total == 0) return 0;
        long long rank = (total + 1) / 2;
        int k = 0;
        while (counts[k] < rank) rank -= counts[k++];
        return 1LL << k;
    }
};
