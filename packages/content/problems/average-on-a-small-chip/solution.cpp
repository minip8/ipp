#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int average(vector<int>& heights) {
        int n = heights.size();
        int q = 0, r = 0;  // the sum so far is q * n + r, with 0 <= r < n
        for (int x : heights) {
            int step = x / n, rest = x % n;
            if (rest < 0) {  // C++ rounds towards zero
                rest += n;
                step--;
            }
            r += rest;
            if (r >= n) {
                r -= n;
                step++;  // before it is added: q + step without the carry may not fit
            }
            q += step;
        }
        return q;
    }
};
