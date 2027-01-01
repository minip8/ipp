#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long totalCost(vector<vector<int>>& power, vector<vector<int>>& price) {
        long long total = 0;
        size_t i = 0, j = 0;
        int powerUsed = 0, priceUsed = 0;  // seconds already counted of runs i and j
        while (i < power.size() && j < price.size()) {
            int step = min(power[i][1] - powerUsed, price[j][1] - priceUsed);
            total += (long long)power[i][0] * price[j][0] * step;
            powerUsed += step;
            priceUsed += step;
            if (powerUsed == power[i][1]) i++, powerUsed = 0;
            if (priceUsed == price[j][1]) j++, priceUsed = 0;
        }
        return total;
    }
};
