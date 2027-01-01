#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> frogsHeard(int n, vector<vector<int>>& ponds) {
        vector<vector<int>> change(n + 1, vector<int>(n + 1, 0));
        for (auto& p : ponds) {
            int top = max(0, p[0] - p[2]), bottom = min(n, p[0] + p[2] + 1);
            int left = max(0, p[1] - p[2]), right = min(n, p[1] + p[2] + 1);
            change[top][left] += p[3];
            change[top][right] -= p[3];
            change[bottom][left] -= p[3];
            change[bottom][right] += p[3];
        }
        vector<vector<int>> heard(n, vector<int>(n));
        for (int r = 0; r < n; r++) {
            int inRow = 0;
            for (int c = 0; c < n; c++) {
                inRow += change[r][c];
                heard[r][c] = inRow + (r ? heard[r - 1][c] : 0);
            }
        }
        return heard;
    }
};
