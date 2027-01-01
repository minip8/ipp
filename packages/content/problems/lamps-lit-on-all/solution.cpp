#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int bestDisplay(vector<int>& counters, int k, int presses) {
        long long best = 0;
        vector<long long> cost(counters.size());
        for (int bit = 30; bit >= 0; bit--) {
            long long mask = best | (1LL << bit);
            for (size_t i = 0; i < counters.size(); i++) cost[i] = raise(counters[i], mask);
            nth_element(cost.begin(), cost.begin() + (k - 1), cost.end());
            if (accumulate(cost.begin(), cost.begin() + k, 0LL) <= presses) best = mask;
        }
        return best;
    }

private:
    // Presses needed until the number contains every bit of mask.
    static long long raise(long long number, long long mask) {
        long long missing = mask & ~number;
        if (!missing) return 0;
        long long low = (2LL << (63 - __builtin_clzll(missing))) - 1;  // the highest missing bit and all below
        return (mask & low) - (number & low);
    }
};
