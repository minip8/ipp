#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Payment {
        string id, card, stall;
        long long time, cents;
    };

    static vector<string> fields(const string& line) {
        vector<string> out;
        stringstream in(line);
        for (string field; getline(in, field, ',');) out.push_back(field);
        return out;
    }

public:
    vector<string> dayReport(vector<string>& payments, vector<string>& flags) {
        unordered_map<string, long long> cards, stalls;  // name -> time of its earliest flag
        for (auto& line : flags) {
            auto f = fields(line);
            auto& known = f[1] == "card" ? cards : stalls;
            long long time = stoll(f[0]);
            auto [it, added] = known.try_emplace(f[2], time);
            if (!added) it->second = min(it->second, time);
        }

        vector<Payment> all;
        for (auto& line : payments) {
            auto f = fields(line);
            all.push_back({f[0], f[2], f[3], stoll(f[1]), stoll(f[4])});
        }
        stable_sort(all.begin(), all.end(), [](const Payment& a, const Payment& b) { return a.time < b.time; });

        const long long never = LLONG_MAX;
        auto flaggedAt = [&](const unordered_map<string, long long>& known, const string& name) {
            auto it = known.find(name);
            return it == known.end() ? never : it->second;
        };
        vector<string> report;
        long long lost = 0;
        for (auto& p : all) {
            long long flagged = min(flaggedAt(cards, p.card), flaggedAt(stalls, p.stall));
            bool refused = flagged <= p.time;
            report.push_back(p.id + (refused ? ",refused" : ",ok"));
            if (!refused && flagged != never) lost += p.cents;
        }
        report.push_back("lost," + to_string(lost));
        return report;
    }
};
