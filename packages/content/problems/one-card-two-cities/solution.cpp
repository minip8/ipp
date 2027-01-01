#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Payment {
        int minute, index;
        string city;
    };

public:
    vector<int> suspicious(vector<string>& payments, int limit, int gap) {
        vector<bool> flagged(payments.size());
        unordered_map<string, vector<Payment>> byCard;
        for (int i = 0; i < (int)payments.size(); i++) {
            stringstream line(payments[i]);
            string card, minute, amount, city;
            getline(line, card, ',');
            getline(line, minute, ',');
            getline(line, amount, ',');
            getline(line, city, ',');
            byCard[card].push_back({stoi(minute), i, city});
            flagged[i] = stoi(amount) > limit;
        }
        for (auto& [card, group] : byCard) {
            sort(group.begin(), group.end(), [](const Payment& a, const Payment& b) { return a.minute < b.minute; });
            unordered_map<string, int> cities;  // city -> payments in the window [lo, hi)
            size_t lo = 0, hi = 0;
            for (auto& p : group) {
                while (hi < group.size() && group[hi].minute <= p.minute + gap) cities[group[hi++].city]++;
                while (group[lo].minute < p.minute - gap) {
                    auto it = cities.find(group[lo++].city);
                    if (--it->second == 0) cities.erase(it);
                }
                if (cities.size() > 1) flagged[p.index] = true;
            }
        }
        vector<int> out;
        for (int i = 0; i < (int)flagged.size(); i++)
            if (flagged[i]) out.push_back(i);
        return out;
    }
};
