#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countOrders(int n, int k) {
        if (n == 1) return k == 1;
        if (k < 3) return 0;
        const long long mod = 1'000'000'007;
        int most = k - 2;
        vector<long long> ways(most + 1);  // ways[j]: orders of 0..m-1 in which j of the mex values 1..m-1 occur
        ways[0] = 1;
        for (int m = 1; m < n; m++) {
            for (int j = most; j >= 0; j--) {
                ways[j] = (ways[j] * (m - 1) + (j ? 2 * ways[j - 1] : 0)) % mod;
            }
        }
        return ways[most];
    }
};
