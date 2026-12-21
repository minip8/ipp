#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int backlogSize(vector<vector<int>>& orders) {
        priority_queue<pair<int, long long>> buys;                                      // max price first
        priority_queue<pair<int, long long>, vector<pair<int, long long>>, greater<>> sells;  // min price first
        for (auto& o : orders) {
            int price = o[0], type = o[2];
            long long amount = o[1];
            if (type == 0) {
                while (amount > 0 && !sells.empty() && sells.top().first <= price) {
                    auto best = sells.top();
                    sells.pop();
                    long long traded = min(amount, best.second);
                    amount -= traded;
                    if (best.second > traded) sells.push({best.first, best.second - traded});
                }
                if (amount > 0) buys.push({price, amount});
            } else {
                while (amount > 0 && !buys.empty() && buys.top().first >= price) {
                    auto best = buys.top();
                    buys.pop();
                    long long traded = min(amount, best.second);
                    amount -= traded;
                    if (best.second > traded) buys.push({best.first, best.second - traded});
                }
                if (amount > 0) sells.push({price, amount});
            }
        }
        long long total = 0;
        for (; !buys.empty(); buys.pop()) total += buys.top().second;
        for (; !sells.empty(); sells.pop()) total += sells.top().second;
        return (int)(total % 1'000'000'007);
    }
};
