#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<long long>> findDeals(vector<int>& cost, vector<int>& cash, vector<vector<int>>& contents) {
        int n = cost.size();
        vector<vector<pair<int, int>>> holders(n);  // part -> (hamper, count)
        vector<int> open(n);                        // parts whose sums are not known yet
        for (auto& row : contents) {
            holders[row[1]].push_back({row[0], row[2]});
            open[row[0]]++;
        }
        vector<long long> buy(n), sell(n);  // all single items inside, bought or sold one by one
        vector<int> order;
        for (int g = 0; g < n; g++) {
            if (open[g]) continue;
            buy[g] = cost[g];
            sell[g] = cash[g];
            order.push_back(g);
        }
        int singles = order.size();
        for (size_t i = 0; i < order.size(); i++) {
            int part = order[i];
            for (auto [hamper, count] : holders[part]) {
                buy[hamper] += count * buy[part];
                sell[hamper] += count * sell[part];
                if (--open[hamper] == 0) order.push_back(hamper);
            }
        }
        vector<vector<long long>> deals;
        for (size_t i = singles; i < order.size(); i++) {
            int h = order[i];
            if (sell[h] > cost[h]) deals.push_back({h, 0, sell[h] - cost[h]});
            if (cash[h] > buy[h]) deals.push_back({h, 1, cash[h] - buy[h]});
        }
        sort(deals.begin(), deals.end());
        return deals;
    }
};
