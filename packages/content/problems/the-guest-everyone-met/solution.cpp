#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int largestTable(vector<int>& arrive, vector<int>& leave) {
        vector<int> arrivals = arrive, departures = leave;
        sort(arrivals.begin(), arrivals.end());
        sort(departures.begin(), departures.end());
        int best = 0;
        for (size_t i = 0; i < arrive.size(); i++) {
            int goneBefore = lower_bound(departures.begin(), departures.end(), arrive[i]) - departures.begin();
            int cameAfter = arrivals.end() - upper_bound(arrivals.begin(), arrivals.end(), leave[i]);
            best = max(best, (int)arrive.size() - goneBefore - cameAfter);
        }
        return best;
    }
};
