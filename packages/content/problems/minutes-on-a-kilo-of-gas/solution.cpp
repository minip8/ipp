#include <bits/stdc++.h>
using namespace std;

class GasLog {
    struct Group {
        vector<string> dates;
        vector<long long> minutes{0}, kilos{0};  // totals of the first i rows
    };
    unordered_map<string, map<string, Group>> groups;  // pilot -> balloon -> rows by date

public:
    GasLog(vector<string>& rows) {
        vector<array<string, 5>> parsed;
        for (auto& row : rows) {
            array<string, 5> f;
            stringstream in(row);
            for (auto& field : f) getline(in, field, ',');
            parsed.push_back(f);
        }
        sort(parsed.begin(), parsed.end(), [](auto& a, auto& b) { return a[4] < b[4]; });
        for (auto& [pilot, balloon, minutes, kilos, date] : parsed) {
            Group& g = groups[pilot][balloon];
            g.dates.push_back(date);
            g.minutes.push_back(g.minutes.back() + stoi(minutes));
            g.kilos.push_back(g.kilos.back() + stoi(kilos));
        }
    }

    vector<string> usage(string pilot, string first, string last) {
        vector<string> out;
        auto it = groups.find(pilot);
        if (it == groups.end()) return out;
        for (auto& [balloon, g] : it->second) {
            auto lo = lower_bound(g.dates.begin(), g.dates.end(), first) - g.dates.begin();
            auto hi = upper_bound(g.dates.begin(), g.dates.end(), last) - g.dates.begin();
            if (lo == hi) continue;
            long long value = 100 * (g.minutes[hi] - g.minutes[lo]) / (g.kilos[hi] - g.kilos[lo]);
            out.push_back(balloon + " " + to_string(value));
        }
        return out;
    }
};
