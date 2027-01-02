#include <bits/stdc++.h>
using namespace std;

class Solution {
    int band = 0;
    long long memo[10][6][6][6];

    // Ways to fill the last `left` columns if the rows still need a, b and c numbers.
    long long count(int left, int a, int b, int c) {
        if (min({a, b, c}) < 0 || max({a, b, c}) > left) return 0;
        if (left == 0) return 1;
        long long& ways = memo[left][a][b][c];
        if (ways >= 0) return ways;
        const long long fillings[] = {0, band, band * (band - 1) / 2, band * (band - 1) * (band - 2) / 6};
        ways = 0;
        for (int layout = 1; layout < 8; layout++) {
            const int x = layout >> 2 & 1, y = layout >> 1 & 1, z = layout & 1;
            ways += fillings[x + y + z] * count(left - 1, a - x, b - y, c - z);
        }
        return ways;
    }

public:
    vector<vector<int>> card(int cols, int perRow, int band, long long k) {
        this->band = band;
        memset(memo, -1, sizeof memo);
        array<int, 3> need{perRow, perRow, perRow};
        if (k > count(cols, perRow, perRow, perRow)) return {};
        vector<vector<int>> rows(3, vector<int>(cols));
        for (int j = 0; j < cols; j++) {
            const int low = j * band;
            // All columns in order: 0 means empty.
            bool found = false;
            for (int p = 0; p <= band && !found; p++)
                for (int q = 0; q <= band && !found; q++)
                    for (int r = 0; r <= band && !found; r++) {
                        if (p + q + r == 0 || (q && q <= p) || (r && r <= max(p, q))) continue;
                        const array<int, 3> rest{need[0] - (p > 0), need[1] - (q > 0), need[2] - (r > 0)};
                        const long long ways = count(cols - j - 1, rest[0], rest[1], rest[2]);
                        if (k > ways) {
                            k -= ways;
                            continue;
                        }
                        rows[0][j] = p ? low + p : 0;
                        rows[1][j] = q ? low + q : 0;
                        rows[2][j] = r ? low + r : 0;
                        need = rest;
                        found = true;
                    }
        }
        return rows;
    }
};
