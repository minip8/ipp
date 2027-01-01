#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> peakTimes(vector<vector<int>>& runs) {
        map<int, int> changes;  // second -> change in load
        for (auto& r : runs) {
            changes[r[0]] += r[2];
            changes[r[1]] -= r[2];
        }
        int load = 0, peak = 0;
        for (auto& [second, change] : changes) {
            load += change;
            peak = max(peak, load);
        }
        vector<int> answer{peak};
        bool open = false;
        for (auto& [second, change] : changes) {
            load += change;  // the load is back at 0 after the first pass
            if ((load == peak) != open) {
                answer.push_back(second);
                open = !open;
            }
        }
        return answer;
    }
};
