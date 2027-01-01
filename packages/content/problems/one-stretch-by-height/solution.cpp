#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> bestRow(vector<int>& heights, int k) {
        int n = heights.size();
        vector<int> shorter(n, n), open;  // shorter[i]: next position with a shorter singer
        for (int i = 0; i < n; i++) {
            while (!open.empty() && heights[open.back()] > heights[i]) {
                shorter[open.back()] = i;
                open.pop_back();
            }
            open.push_back(i);
        }
        int best = 0;
        for (int start = 0; start + k <= n;) {
            int p = start, end = start + k;
            while (p < end && shorter[p] >= end) p++;
            if (p == end) return heights;  // already in order
            best = start;
            start = p + 1;  // starts up to p change position p or an earlier one
        }
        vector<int> row = heights;
        sort(row.begin() + best, row.begin() + best + k);
        return row;
    }
};
