#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> windAtWaves(vector<vector<int>>& waves, vector<vector<int>>& winds) {
        unordered_map<int, int> latest;  // beach -> speed in its last report so far
        vector<int> answer;
        size_t j = 0;
        for (auto& wave : waves) {
            for (; j < winds.size() && winds[j][0] <= wave[0]; j++) latest[winds[j][1]] = winds[j][2];
            auto it = latest.find(wave[1]);
            answer.push_back(it == latest.end() ? -1 : it->second);
        }
        return answer;
    }
};
