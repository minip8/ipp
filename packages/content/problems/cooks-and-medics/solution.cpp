#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> cheapestCrews(vector<int>& fees, string skills) {
        vector<long long> cooks, medics, units;
        for (size_t i = 0; i < fees.size(); i++) {
            if (skills[i] == 'C') cooks.push_back(fees[i]);
            if (skills[i] == 'M') medics.push_back(fees[i]);
            if (skills[i] == 'B') units.push_back(fees[i]);
        }
        sort(cooks.begin(), cooks.end());
        sort(medics.begin(), medics.end());
        // Each unit raises both counts by one: a cook with a medic, or one person who can do both.
        for (size_t i = 0; i < min(cooks.size(), medics.size()); i++) units.push_back(cooks[i] + medics[i]);
        sort(units.begin(), units.end());

        vector<long long> answer(fees.size(), -1);
        long long total = 0;
        for (size_t k = 0; k < units.size(); k++) answer[k] = total += units[k];
        return answer;
    }
};
