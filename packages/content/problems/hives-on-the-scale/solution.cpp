#include <bits/stdc++.h>
using namespace std;

class HiveLog {
    struct Hive {
        long long id;
        long long weighings = 0, roughness = 0;
        int longestGap = 0, turns = 0, repeats = 0;
        int lastPosition = 0, lastGrams = 0, lastChange = 0;
    };

public:
    vector<vector<long long>> summary(const vector<int>& hive, const vector<int>& grams) {
        const int n = (int)hive.size();
        vector<Hive> hives;  // in the order of their first entry
        unordered_map<int, int> indexOf;
        unordered_set<long long> shown;  // hive and weight in one number
        indexOf.reserve(n);
        shown.reserve(n);

        for (int i = 0; i < n; ++i) {
            auto [it, isNew] = indexOf.try_emplace(hive[i], (int)hives.size());
            if (isNew) hives.push_back({hive[i]});
            Hive& h = hives[it->second];
            if (h.weighings > 0) {
                const int change = grams[i] - h.lastGrams;
                h.roughness += (long long)change * change;
                h.longestGap = max(h.longestGap, i - h.lastPosition);
                // No change counts as a rise.
                if (h.weighings > 1 && (change < 0) != (h.lastChange < 0)) ++h.turns;
                h.lastChange = change;
            }
            if (!shown.insert((long long)it->second << 32 | grams[i]).second) ++h.repeats;
            ++h.weighings;
            h.lastPosition = i;
            h.lastGrams = grams[i];
        }

        stable_sort(hives.begin(), hives.end(),
                    [](const Hive& a, const Hive& b) { return a.roughness > b.roughness; });
        vector<vector<long long>> rows;
        rows.reserve(hives.size());
        for (const Hive& h : hives)
            rows.push_back({h.id, h.weighings, h.roughness, h.longestGap, h.turns, h.repeats});
        return rows;
    }
};
