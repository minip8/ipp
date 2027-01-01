#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countMessages(string digits) {
        const int LIMIT = 1000000, MOD = 1000000007;
        vector<char> prime(LIMIT, 1);
        prime[0] = prime[1] = 0;
        for (int p = 2; p * p < LIMIT; p++) {
            if (!prime[p]) continue;
            for (int q = p * p; q < LIMIT; q += p) prime[q] = 0;
        }
        int n = digits.size();
        vector<int> ways(n + 1);  // ways[i]: messages that give the first i digits
        ways[0] = 1;
        for (int i = 0; i < n; i++) {
            if (ways[i] == 0 || digits[i] == '0') continue;
            int value = 0;
            for (int j = i; j < min(i + 6, n); j++) {
                value = value * 10 + (digits[j] - '0');
                if (prime[value]) ways[j + 1] = (ways[j + 1] + ways[i]) % MOD;
            }
        }
        return ways[n];
    }
};
