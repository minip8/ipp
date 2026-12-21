#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int longestUnderCap(vector<int>& nums, long long k) {
        // Prefix maxima of the prefix sums (P[0] = 0 included): non-decreasing, so searchable.
        vector<long long> maxima{0};
        maxima.reserve(nums.size() + 1);
        long long running = 0;
        int best = 0;
        for (int j = 1; j <= (int)nums.size(); j++) {
            running += nums[j - 1];
            int i = lower_bound(maxima.begin(), maxima.end(), running - k) - maxima.begin();
            if (i < j) best = max(best, j - i);
            maxima.push_back(max(maxima.back(), running));
        }
        return best;
    }
};
