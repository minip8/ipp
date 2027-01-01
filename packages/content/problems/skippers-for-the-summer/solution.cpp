#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Totals {
        int trips = 0, score = 0, recent = 0;
    };

public:
    vector<string> invited(vector<string>& skippers, vector<int>& scores, vector<bool>& recent,
                           int minTrips, int minAverage, int minRecentPercent) {
        unordered_map<string, Totals> totals;
        for (size_t i = 0; i < skippers.size(); i++) {
            Totals& t = totals[skippers[i]];
            t.trips++;
            t.score += scores[i];
            t.recent += recent[i];
        }
        vector<string> names;
        for (auto& [name, t] : totals)
            if (t.trips >= minTrips && t.score >= minAverage * t.trips &&
                100 * t.recent >= minRecentPercent * t.trips)
                names.push_back(name);
        sort(names.begin(), names.end());
        return names;
    }
};
