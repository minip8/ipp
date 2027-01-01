#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countRoutes(int lanes, int length, vector<vector<int>>& gates) {
        const long long MOD = 1000000007;
        vector<int> gateAt(length, -1);
        for (auto& g : gates) {
            if (gateAt[g[1]] >= 0) return 0;  // all gates are different, so this is another lane
            gateAt[g[1]] = g[0];
        }
        vector<long long> ways(lanes), next(lanes);
        ways[0] = 1;
        for (int p = 0; p < length; p++) {
            if (p > 0) {
                for (int l = 0; l < lanes; l++) {
                    long long sum = ways[l];
                    if (l > 0) sum += ways[l - 1];
                    if (l + 1 < lanes) sum += ways[l + 1];
                    next[l] = sum % MOD;
                }
                swap(ways, next);
            }
            if (gateAt[p] >= 0)
                for (int l = 0; l < lanes; l++)
                    if (l != gateAt[p]) ways[l] = 0;
        }
        return ways[0];
    }
};
