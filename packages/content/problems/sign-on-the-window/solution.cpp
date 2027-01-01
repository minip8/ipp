#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int lettersOff(string sign, int k) {
        int n = sign.size();
        // off[l][r]: fewest letters to switch off in sign[l..r]; 0 where l >= r
        vector<vector<int>> off(n + 1, vector<int>(n, 0));
        for (int l = n - 2; l >= 0; l--) {
            for (int r = l + 1; r < n; r++) {
                off[l][r] = sign[l] == sign[r] ? off[l + 1][r - 1] : 1 + min(off[l + 1][r], off[l][r - 1]);
            }
        }
        return off[0][n - 1] <= k ? off[0][n - 1] : -1;
    }
};
