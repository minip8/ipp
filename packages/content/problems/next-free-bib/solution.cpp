#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> bibNumbers(vector<int>& wishes) {
        vector<int> bibs(wishes.size());
        unordered_set<int> taken;
        queue<pair<int, int>> line;  // runner, number they want now
        for (int i = 0; i < (int)wishes.size(); i++) line.push({i, wishes[i]});
        while (!line.empty()) {
            auto [runner, number] = line.front();
            line.pop();
            if (taken.insert(number).second) bibs[runner] = number;
            else line.push({runner, number + 1});
        }
        return bibs;
    }
};
