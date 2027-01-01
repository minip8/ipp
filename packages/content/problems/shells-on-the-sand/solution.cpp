#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long bestScore(vector<int>& kinds, vector<int>& points) {
        unordered_map<int, int> cheapest;
        long long later = 0;  // points of the shells that do not open a kind
        for (size_t i = 0; i < kinds.size(); i++) {
            auto [it, isNew] = cheapest.try_emplace(kinds[i], points[i]);
            if (isNew) continue;
            later += max(it->second, points[i]);
            it->second = min(it->second, points[i]);
        }
        vector<int> openers;
        for (auto& [kind, p] : cheapest) openers.push_back(p);
        sort(openers.begin(), openers.end());
        long long score = later * (long long)openers.size();
        for (size_t i = 0; i < openers.size(); i++) score += (long long)(i + 1) * openers[i];
        return score;
    }
};
