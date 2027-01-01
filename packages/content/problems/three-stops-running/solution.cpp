#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> commonTrios(vector<vector<int>>& scans) {
        unordered_map<int, vector<pair<int, int>>> byVisitor;  // visitor -> (time, stop)
        for (auto& s : scans) byVisitor[s[0]].push_back({s[1], s[2]});

        map<array<int, 3>, int> visitors;  // trio -> number of different visitors
        for (auto& [visitor, rides] : byVisitor) {
            sort(rides.begin(), rides.end());
            set<array<int, 3>> made;
            for (size_t i = 2; i < rides.size(); i++)
                made.insert({rides[i - 2].second, rides[i - 1].second, rides[i].second});
            for (auto& trio : made) visitors[trio]++;
        }

        vector<vector<int>> ranked;
        for (auto& [t, count] : visitors) ranked.push_back({t[0], t[1], t[2], count});
        // The map is already in trio order, so a stable sort by count keeps the tie order.
        stable_sort(ranked.begin(), ranked.end(), [](auto& x, auto& y) { return x[3] > y[3]; });
        return ranked;
    }
};
