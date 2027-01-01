#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int longestDash(int rows, int cols, vector<int>& cat, vector<vector<int>>& sprinklers) {
        int r = cat[0], c = cat[1];
        int above = -1, below = rows, left = -1, right = cols;
        for (auto& s : sprinklers) {
            if (s[0] < r) above = max(above, s[0]);
            else below = min(below, s[0]);
            if (s[1] < c) left = max(left, s[1]);
            else right = min(right, s[1]);
        }
        return max({r - above, below - r, c - left, right - c}) - 1;
    }
};
