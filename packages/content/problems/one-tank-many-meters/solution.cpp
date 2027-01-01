#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> tankLevels(vector<vector<vector<int>>>& logs) {
        using Entry = array<int, 3>;  // minute, pipe, position in the log
        priority_queue<Entry, vector<Entry>, greater<Entry>> next;
        for (int pipe = 0; pipe < (int)logs.size(); pipe++)
            if (!logs[pipe].empty()) next.push({logs[pipe][0][0], pipe, 0});
        long long level = 0;
        vector<long long> levels;
        while (!next.empty()) {
            auto [minute, pipe, at] = next.top();
            next.pop();
            level += logs[pipe][at][1];
            levels.push_back(level);
            if (at + 1 < (int)logs[pipe].size()) next.push({logs[pipe][at + 1][0], pipe, at + 1});
        }
        return levels;
    }
};
