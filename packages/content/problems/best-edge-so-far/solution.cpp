#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> leaders(vector<vector<int>>& trades) {
        unordered_map<int, long long> score;
        set<pair<long long, int>> order;  // (-score, trader)
        vector<int> out;
        for (auto& t : trades) {
            int trader = t[0];
            long long edge = (long long)(t[3] - t[2]) * t[1];
            auto [it, isNew] = score.try_emplace(trader, 0);
            if (!isNew) order.erase({-it->second, trader});
            it->second += edge;
            order.insert({-it->second, trader});
            out.push_back(order.begin()->second);
        }
        return out;
    }
};
