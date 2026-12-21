#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long bestTripletValue(vector<int>& nums) {
        long long best = 0, maxI = 0, maxDiff = 0;
        for (long long x : nums) {
            best = max(best, maxDiff * x);      // x as k
            maxDiff = max(maxDiff, maxI - x);   // x as j
            maxI = max(maxI, x);                // x as i
        }
        return best;
    }
};
