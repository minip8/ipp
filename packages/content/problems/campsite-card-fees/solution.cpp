#include <bits/stdc++.h>
using namespace std;

class Solution {
    static vector<vector<string>> rows(const string& csv) {
        vector<vector<string>> out;
        stringstream text(csv);
        string line, field;
        getline(text, line);  // header
        while (getline(text, line)) {
            stringstream fields(line);
            out.emplace_back();
            while (getline(fields, field, ',')) out.back().push_back(field);
        }
        return out;
    }

public:
    vector<string> feesPerCamp(string payments, string rates, string currencies, int lostFee) {
        map<pair<string, string>, pair<long long, long long>> rateOf;  // (country, method) -> (points, fixed)
        for (auto& r : rows(rates)) rateOf[{r[0], r[1]}] = {stoll(r[2]), stoll(r[3])};
        unordered_map<string, long long> worth;
        for (auto& r : rows(currencies)) worth[r[0]] = stoll(r[1]);

        auto stayFee = [&](long long amount, const string& currency, const string& country, const string& method) {
            const string any = "*";
            auto it = rateOf.find({country, method});
            if (it == rateOf.end()) it = rateOf.find({country, any});
            if (it == rateOf.end()) it = rateOf.find({any, method});
            if (it == rateOf.end()) it = rateOf.find({any, any});
            auto [points, fixed] = it->second;
            const long long unit = 100000000;
            return (amount * worth[currency] * points + unit / 2) / unit + fixed;
        };

        map<string, long long> owed;
        for (auto& p : rows(payments)) {
            long long& total = owed[p[0]];
            if (p[1] == "stay") total += stayFee(stoll(p[2]), p[3], p[4], p[5]);
            if (p[1] == "lost") total += lostFee;
        }
        vector<string> out;
        for (auto& [camp, total] : owed) out.push_back(camp + "," + to_string(total));
        return out;
    }
};
