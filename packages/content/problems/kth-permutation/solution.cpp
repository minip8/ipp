#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> kthPermutation(int n, long long k) {
        vector<long long> fact(n + 1, 1);
        for (int i = 1; i <= n; i++) fact[i] = fact[i - 1] * i;
        vector<int> remaining(n);
        iota(remaining.begin(), remaining.end(), 1);
        k -= 1;  // 0-based
        vector<int> out;
        for (int i = n; i >= 1; i--) {
            long long block = fact[i - 1];
            int idx = (int)(k / block);
            out.push_back(remaining[idx]);
            remaining.erase(remaining.begin() + idx);
            k %= block;
        }
        return out;
    }
};
