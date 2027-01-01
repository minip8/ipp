#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<long long>> dailyTotals(vector<vector<int>>& sales, vector<vector<int>>& rates) {
        unordered_map<int, vector<pair<int, int>>> byCurrency;  // currency -> (start, rate), sorted
        for (auto& r : rates) byCurrency[r[0]].push_back({r[1], r[2]});
        for (auto& [currency, list] : byCurrency) sort(list.begin(), list.end());

        map<int, long long> sums;  // day -> total in ten-thousandths of a cent
        for (auto& s : sales) {
            auto it = byCurrency.find(s[1]);
            if (it == byCurrency.end()) continue;
            auto next = upper_bound(it->second.begin(), it->second.end(), make_pair(s[0], INT_MAX));
            if (next == it->second.begin()) continue;
            sums[s[0]] += (long long)s[2] * prev(next)->second;
        }
        vector<vector<long long>> totals;
        for (auto& [day, sum] : sums) totals.push_back({day, (sum + 5000) / 10000});
        return totals;
    }
};
