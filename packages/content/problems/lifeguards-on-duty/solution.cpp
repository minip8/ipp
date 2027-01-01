#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> timeline(vector<vector<int>>& shifts) {
        map<int, vector<pair<int, int>>> changes;
        for (auto& s : shifts) {
            changes[s[1]].push_back({s[0], 1});
            changes[s[2]].push_back({s[0], -1});
        }
        map<int, int> running;  // guard -> shifts running now, only if not 0
        vector<vector<int>> answer;
        for (auto it = changes.begin(); next(it) != changes.end(); ++it) {
            for (auto [guard, change] : it->second)
                if ((running[guard] += change) == 0) running.erase(guard);
            vector<int> stretch = {it->first, next(it)->first};
            for (auto& [guard, count] : running) stretch.push_back(guard);
            answer.push_back(stretch);
        }
        return answer;
    }
};
