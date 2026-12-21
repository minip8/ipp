#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int minRangeAfterRemoval(vector<int>& nums, int k) {
        int n = nums.size();
        vector<int> preMin(n + 1, INT_MAX), preMax(n + 1, INT_MIN);
        vector<int> sufMin(n + 1, INT_MAX), sufMax(n + 1, INT_MIN);
        for (int i = 0; i < n; i++) {
            preMin[i + 1] = min(preMin[i], nums[i]);
            preMax[i + 1] = max(preMax[i], nums[i]);
        }
        for (int i = n - 1; i >= 0; i--) {
            sufMin[i] = min(sufMin[i + 1], nums[i]);
            sufMax[i] = max(sufMax[i + 1], nums[i]);
        }
        int best = INT_MAX;
        for (int i = 0; i + k <= n; i++) {
            int hi = max(preMax[i], sufMax[i + k]);
            int lo = min(preMin[i], sufMin[i + k]);
            best = min(best, hi - lo);
        }
        return best;
    }
};
