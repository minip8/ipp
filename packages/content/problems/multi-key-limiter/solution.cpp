#include <bits/stdc++.h>
using namespace std;

class MultiLimiter {
    vector<vector<int>> limits;
    vector<unordered_map<int, deque<int>>> accepted;  // per property: value -> times

public:
    MultiLimiter(vector<vector<int>>& limits) : limits(limits), accepted(limits.size()) {}

    bool allow(int time, vector<int>& keys) {
        for (size_t j = 0; j < keys.size(); j++) {
            auto it = accepted[j].find(keys[j]);
            if (it == accepted[j].end()) continue;
            deque<int>& times = it->second;
            while (!times.empty() && times.front() <= time - limits[j][1]) times.pop_front();
            if ((int)times.size() >= limits[j][0]) return false;
        }
        for (size_t j = 0; j < keys.size(); j++) accepted[j][keys[j]].push_back(time);
        return true;
    }
};
