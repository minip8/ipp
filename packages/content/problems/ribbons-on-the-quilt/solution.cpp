#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> turnPatches(vector<vector<int>>& quilt, int turns) {
        int n = quilt.size();
        for (turns %= 4; turns > 0; turns--) {
            vector<vector<int>> next = quilt;
            for (int r = 0; r < n; r++)
                for (int c = 0; c < n; c++)
                    if (r != c && r + c != n - 1) next[r][c] = quilt[n - 1 - c][r];
            quilt = next;
        }
        return quilt;
    }
};
