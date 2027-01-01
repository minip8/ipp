#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long leastSeconds(vector<int>& learn, vector<int>& dance, int total) {
        long long best = LLONG_MAX, first = 0, quickest = LLONG_MAX;
        int most = min<int>(learn.size(), total);
        for (int i = 0; i < most; i++) {
            first += learn[i] + (long long)dance[i];
            quickest = min<long long>(quickest, dance[i]);
            best = min(best, first + (total - i - 1) * quickest);
        }
        return best;
    }
};
