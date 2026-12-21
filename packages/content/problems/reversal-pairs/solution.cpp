#include <bits/stdc++.h>
using namespace std;

class Solution {
    static long long rev(long long x) {
        long long r = 0;
        for (; x; x /= 10) r = r * 10 + x % 10;
        return r;
    }

public:
    int countBalancedPairs(vector<int>& nums) {
        const long long MOD = 1'000'000'007;
        unordered_map<long long, long long> seen;
        seen.reserve(nums.size() * 2);
        long long pairs = 0;
        for (int x : nums) {
            long long& c = seen[x - rev(x)];
            pairs = (pairs + c) % MOD;
            c++;
        }
        return (int)pairs;
    }
};
