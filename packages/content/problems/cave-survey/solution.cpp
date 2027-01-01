#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<vector<int>> rows;

    // Returns the height below and including the chamber, and whether it is even.
    pair<int, bool> walk(const vector<int>& left, const vector<int>& right, int chamber, int depth) {
        if (chamber == -1) return {0, true};
        size_t row = rows.size();
        rows.push_back({chamber, depth, 0});
        auto [a, evenA] = walk(left, right, left[chamber], depth + 1);
        auto [b, evenB] = walk(left, right, right[chamber], depth + 1);
        bool even = evenA && evenB && abs(a - b) <= 1;
        rows[row][2] = even;
        return {max(a, b) + 1, even};
    }

public:
    vector<vector<int>> survey(vector<int>& left, vector<int>& right) {
        rows.clear();
        walk(left, right, 0, 0);
        return rows;
    }
};
