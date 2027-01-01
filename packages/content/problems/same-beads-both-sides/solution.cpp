#include <bits/stdc++.h>
using namespace std;

class Solution {
    // For every position, the letters seen so far, the one seen most recently first.
    // near[i] holds (position of the letter's latest sighting, letter) after reading beads[i].
    static vector<vector<pair<int, int>>> sightings(const string& beads) {
        vector<vector<pair<int, int>>> near;
        vector<pair<int, int>> order;
        for (int i = 0; i < (int)beads.size(); i++) {
            int letter = beads[i] - 'a';
            order.erase(remove_if(order.begin(), order.end(), [&](auto& e) { return e.second == letter; }), order.end());
            order.insert(order.begin(), {i, letter});
            near.push_back(order);
        }
        return near;
    }

public:
    long long countCuts(string beads) {
        int n = beads.size();
        auto before = sightings(beads);
        auto after = sightings(string(beads.rbegin(), beads.rend()));  // position p here is n - 1 - p in beads
        long long total = 0;
        for (int j = 0; j + 1 < n; j++) {
            auto& l = before[j];
            auto& r = after[n - 2 - j];
            int seenL = 0, seenR = 0;
            for (size_t t = 0; t < min(l.size(), r.size()); t++) {
                seenL |= 1 << l[t].second;
                seenR |= 1 << r[t].second;
                if (seenL != seenR) continue;
                long long a = l[t].first - (t + 1 < l.size() ? l[t + 1].first : -1);
                long long b = r[t].first - (t + 1 < r.size() ? r[t + 1].first : -1);
                total += a * b;
            }
        }
        return total;
    }
};
