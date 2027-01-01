#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long mostCones(vector<int>& scoops) {
        long long low = 0, high = accumulate(scoops.begin(), scoops.end(), 0LL) / 3;
        while (low < high) {
            long long cones = (low + high + 1) / 2, usable = 0;
            for (int s : scoops) usable += min<long long>(s, cones);  // at most one scoop per cone
            if (usable >= 3 * cones) low = cones;
            else high = cones - 1;
        }
        return low;
    }
};
