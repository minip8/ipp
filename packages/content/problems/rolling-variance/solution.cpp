#include <bits/stdc++.h>
using namespace std;

class RollingStats {
    vector<long long> ring;
    size_t next = 0;
    long long count = 0, sum = 0, squares = 0;

public:
    RollingStats(int window) : ring(window) {}

    vector<long long> add(int value) {
        long long x = value, old = ring[next];  // 0 while the ring is not full
        ring[next] = x;
        next = (next + 1) % ring.size();
        count = min<long long>(count + 1, ring.size());
        sum += x - old;
        squares += x * x - old * old;

        long long mean = sum / count;
        if (sum % count < 0) mean--;
        return {mean, (count * squares - sum * sum) / (count * count)};
    }
};
