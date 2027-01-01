#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long heldBack(vector<string>& channels, vector<int>& amounts, vector<string>& ruleChannels,
                       vector<vector<int>>& rules, vector<int>& fallback) {
        unordered_map<string, long long> totals;
        for (size_t i = 0; i < channels.size(); i++) totals[channels[i]] += amounts[i];
        unordered_map<string, size_t> ruleOf;
        for (size_t j = 0; j < ruleChannels.size(); j++) ruleOf[ruleChannels[j]] = j;

        long long held = 0;
        for (auto& [channel, total] : totals) {
            auto it = ruleOf.find(channel);
            const vector<int>& rule = it == ruleOf.end() ? fallback : rules[it->second];
            held += min(total * rule[0] / 10000, (long long)rule[1]);
        }
        return held;
    }
};
