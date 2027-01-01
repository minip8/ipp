#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Entry {
        long long time;
        string camp, item;
        long long change;
    };

public:
    vector<string> finalStock(vector<string>& entries, string depot) {
        vector<Entry> log;
        for (auto& line : entries) {
            istringstream in(line);
            Entry e;
            in >> e.time >> e.camp >> e.item >> e.change;
            log.push_back(e);
        }
        stable_sort(log.begin(), log.end(), [](const Entry& a, const Entry& b) { return a.time < b.time; });

        map<pair<string, string>, long long> stock;
        for (auto& e : log) {
            long long& own = stock[{e.camp, e.item}];
            long long left = own + e.change;
            if (left >= 0) {
                own = left;
                continue;
            }
            if (e.camp == depot) continue;
            long long& reserve = stock[{depot, e.item}];
            if (reserve >= -left) {
                own = 0;
                reserve += left;
            }
        }
        vector<string> result;
        for (auto& [key, amount] : stock)
            if (amount) result.push_back(key.first + " " + key.second + " " + to_string(amount));
        return result;
    }
};
