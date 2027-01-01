#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countWalks(vector<string>& field, int most) {
        const int MOD = 1'000'000'007;
        int cols = field[0].size();
        // walks[c][u]: walks to column c of the current row through u nettle squares
        vector<vector<int>> walks(cols, vector<int>(most + 1));
        for (size_t r = 0; r < field.size(); r++) {
            for (int c = 0; c < cols; c++) {
                auto& here = walks[c];
                if (r == 0 && c == 0) here[0] = 1;
                if (c > 0) {
                    for (int u = 0; u <= most; u++) here[u] = (here[u] + walks[c - 1][u]) % MOD;
                }
                if (field[r][c] == '#') {
                    for (int u = most; u > 0; u--) here[u] = here[u - 1];
                    here[0] = 0;
                }
            }
        }
        long long total = 0;
        for (int count : walks[cols - 1]) total += count;
        return total % MOD;
    }
};
