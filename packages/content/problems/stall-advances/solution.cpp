#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Pot {
        long long total = 0, left = 0;
        vector<pair<string, long long>> paid;  // id and cents, in the order served
    };

    static vector<string> fields(const string& line) {
        vector<string> out;
        stringstream in(line);
        for (string field; getline(in, field, ',');) out.push_back(field);
        return out;
    }

public:
    vector<string> payouts(vector<string>& sales, vector<string>& advances) {
        map<array<string, 3>, Pot> pots;  // day, stall, method
        for (auto& sale : sales) {
            auto f = fields(sale);
            pots[{f[2], f[0], f[1]}].total += stoll(f[3]);
        }
        for (auto& [key, pot] : pots) pot.left = pot.total;

        for (auto& advance : advances) {
            auto f = fields(advance);
            auto it = pots.find({f[3], f[1], f[2]});
            if (it == pots.end()) continue;
            Pot& pot = it->second;
            long long claim = stoll(f[4]);  // stops at a '%'
            if (f[4].back() == '%') claim = pot.total * claim / 100;
            long long cents = min(claim, pot.left);
            if (cents == 0) continue;
            pot.left -= cents;
            pot.paid.push_back({f[0], cents});
        }

        vector<string> lines;
        for (auto& [key, pot] : pots) {
            string start = key[0] + "," + key[1] + "," + key[2] + ",";
            lines.push_back(start + key[1] + "," + to_string(pot.left));
            for (auto& [id, cents] : pot.paid) lines.push_back(start + id + "," + to_string(cents));
        }
        return lines;
    }
};
