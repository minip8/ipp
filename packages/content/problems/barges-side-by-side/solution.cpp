#include <bits/stdc++.h>
using namespace std;

class Solution {
    // Sorts v[lo, hi) and returns the number of pairs in it whose first element is strictly larger.
    int sortAndCount(vector<int>& v, vector<int>& merged, int lo, int hi) {
        if (hi - lo < 2) return 0;
        int mid = lo + (hi - lo) / 2;
        int count = sortAndCount(v, merged, lo, mid) + sortAndCount(v, merged, mid, hi);
        int left = lo, right = mid;
        for (int out = lo; out < hi; out++) {
            if (right == hi || (left < mid && v[left] <= v[right])) {
                merged[out] = v[left++];
            } else {
                count += mid - left;  // everything still waiting on the left is faster
                merged[out] = v[right++];
            }
        }
        copy(merged.begin() + lo, merged.begin() + hi, v.begin() + lo);
        return count;
    }

public:
    int countMeetings(vector<int>& position, vector<int>& speed) {
        int n = position.size();
        vector<int> order(n), speeds(n), merged(n);
        iota(order.begin(), order.end(), 0);
        sort(order.begin(), order.end(), [&](int a, int b) { return position[a] < position[b]; });
        for (int i = 0; i < n; i++) speeds[i] = speed[order[i]];
        return sortAndCount(speeds, merged, 0, n);
    }
};
