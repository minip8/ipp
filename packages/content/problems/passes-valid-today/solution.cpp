#include <bits/stdc++.h>
using namespace std;

class PassBook {
    vector<int> firsts, lasts;
    int peak;

public:
    PassBook(vector<vector<int>>& passes) {
        for (auto& p : passes) {
            firsts.push_back(p[0]);
            lasts.push_back(p[1]);
        }
        sort(firsts.begin(), firsts.end());
        sort(lasts.begin(), lasts.end());
        vector<int> counts = valid(firsts);  // the count only ever goes up on a first day
        peak = *max_element(counts.begin(), counts.end());
    }

    int most() { return peak; }

    vector<int> valid(vector<int>& days) {
        vector<int> counts;
        for (int d : days) {
            auto started = upper_bound(firsts.begin(), firsts.end(), d) - firsts.begin();
            auto ended = lower_bound(lasts.begin(), lasts.end(), d) - lasts.begin();
            counts.push_back(started - ended);
        }
        return counts;
    }
};
