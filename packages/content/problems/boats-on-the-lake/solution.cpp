#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> exactly(vector<vector<int>>& trips, int x) {
        vector<pair<int, int>> changes;
        for (auto& t : trips) {
            changes.push_back({t[0], 1});
            changes.push_back({t[1], -1});
        }
        sort(changes.begin(), changes.end());
        vector<vector<int>> periods;
        int boats = 0, opened = 0;
        for (size_t i = 0; i < changes.size();) {
            int time = changes[i].first, before = boats;
            while (i < changes.size() && changes[i].first == time) boats += changes[i++].second;
            if (before != x && boats == x) opened = time;
            if (before == x && boats != x) periods.push_back({opened, time});
        }
        return periods;
    }
};
