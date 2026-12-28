#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> countBelow(vector<long long>& limits) {
        vector<long long> counts;
        for (long long n : limits) counts.push_back(below(n));
        return counts;
    }

private:
    long long below(long long n) {
        long long index = 0;  // the digits of a plain number, read in binary
        for (int shift = 62; shift >= 0; shift -= 2) {
            int digit = (n >> shift) & 3;
            if (digit >= 2) {
                int left = shift / 2 + 1;  // this digit and all below it become 1
                return (index << left) | ((1LL << left) - 1);
            }
            index = index << 1 | digit;
        }
        return index - 1;  // n itself is plain
    }
};
