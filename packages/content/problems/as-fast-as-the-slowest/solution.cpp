#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long bestSpeed(vector<int>& speed, vector<int>& price, int budget) {
        int n = speed.size();
        auto affordable = [&](long long target) {
            long long left = budget;
            for (int i = 0; i < n; i++) {
                left -= (target - 1) / speed[i] * price[i];  // machines besides the first one
                if (left < 0) return false;
            }
            return true;
        };
        long long low = *min_element(speed.begin(), speed.end());  // reached without buying anything
        long long high = LLONG_MAX;
        for (int i = 0; i < n; i++) high = min(high, speed[i] * (budget / price[i] + 1LL));
        while (low < high) {
            long long middle = low + (high - low + 1) / 2;
            if (affordable(middle)) low = middle;
            else high = middle - 1;
        }
        return low;
    }
};
