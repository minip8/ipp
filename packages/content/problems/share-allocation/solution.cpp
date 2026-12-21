#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> unfilledBidders(vector<vector<int>>& bids, int totalShares) {
        vector<vector<int>> order = bids;
        sort(order.begin(), order.end(), [](const vector<int>& a, const vector<int>& b) {
            if (a[2] != b[2]) return a[2] > b[2];  // price, highest first
            if (a[3] != b[3]) return a[3] < b[3];  // then earliest
            return a[0] < b[0];
        });
        long long left = totalShares;
        vector<int> unfilled;
        for (size_t i = 0; i < order.size();) {
            size_t j = i;
            long long demand = 0;
            while (j < order.size() && order[j][2] == order[i][2]) demand += order[j++][1];
            if (left >= demand) {
                left -= demand;
            } else {
                // Shares run out at this level: the earliest `left` bids get at least one each.
                for (size_t k = i + (size_t)min<long long>(left, j - i); k < j; k++) unfilled.push_back(order[k][0]);
                left = 0;
            }
            i = j;
        }
        sort(unfilled.begin(), unfilled.end());
        return unfilled;
    }
};
