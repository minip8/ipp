#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int bestWindowMinimum(vector<int>& nums, int k) {
        deque<int> window;  // indices; their values increase from front to back
        int best = -1;
        for (int i = 0; i < (int)nums.size(); i++) {
            while (!window.empty() && nums[window.back()] >= nums[i]) window.pop_back();
            window.push_back(i);
            if (window.front() <= i - k) window.pop_front();
            if (i >= k - 1) best = max(best, nums[window.front()]);
        }
        return best;
    }
};
