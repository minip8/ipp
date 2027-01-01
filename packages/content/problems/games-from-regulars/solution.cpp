#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> suggest(vector<vector<string>>& regulars, vector<string>& played) {
        unordered_set<string> known(played.begin(), played.end());
        unordered_map<string, int> count;
        for (auto& games : regulars) {
            size_t shared = 0;
            for (auto& g : games) shared += known.count(g);
            if (shared < known.size()) continue;
            for (auto& g : games)
                if (!known.count(g)) count[g]++;
        }
        vector<pair<int, string>> order;
        for (auto& [game, c] : count) order.push_back({-c, game});
        sort(order.begin(), order.end());
        vector<string> out;
        for (auto& [c, game] : order) out.push_back(game);
        return out;
    }
};
