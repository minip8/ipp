#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countPaths(vector<int>& slabs, int length) {
        const int MOD = 1'000'000'007;
        vector<int> ways(length + 1);  // ways[t]: paths of length t
        ways[0] = 1;
        for (int t = 1; t <= length; t++) {
            long long sum = 0;
            for (int s : slabs)
                if (s <= t) sum += ways[t - s];
            ways[t] = (int)(sum % MOD);
        }
        return ways[length];
    }
};
