#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long bestWorth(vector<int>& stamps) {
        vector<long long> worth(*max_element(stamps.begin(), stamps.end()) + 1);
        for (int value : stamps) worth[value] += value;
        long long best = 0, before = 0;  // best totals over all values so far, and over all but the last
        for (long long w : worth) {
            long long next = max(best, before + w);
            before = best;
            best = next;
        }
        return best;
    }
};
