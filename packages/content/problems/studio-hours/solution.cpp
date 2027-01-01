#include <bits/stdc++.h>
using namespace std;

class StudioAccount {
    struct Pass {
        int first;
        long long left;
    };
    map<pair<int, int>, Pass> passes;  // (last, id) -> pass

public:
    void grant(int id, int minutes, int first, int last) { passes[{last, id}] = {first, minutes}; }

    bool spend(int day, long long minutes) {
        if (balance(day) < minutes) return false;
        for (auto it = passes.lower_bound({day, 0}); minutes > 0; ++it) {
            Pass& pass = it->second;
            if (pass.first > day) continue;
            long long taken = min(pass.left, minutes);
            pass.left -= taken;
            minutes -= taken;
        }
        return true;
    }

    long long balance(int day) {
        long long sum = 0;
        for (auto it = passes.lower_bound({day, 0}); it != passes.end(); ++it)
            if (it->second.first <= day) sum += it->second.left;
        return sum;
    }
};
