#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<int> added, best;  // added to the whole range of a node; largest value inside it

    void add(int node, int lo, int hi, int from, int to) {  // all ranges without their end
        if (to <= lo || hi <= from) return;
        if (from <= lo && hi <= to) {
            added[node]++;
            best[node]++;
            return;
        }
        int mid = (lo + hi) / 2;
        add(2 * node, lo, mid, from, to);
        add(2 * node + 1, mid, hi, from, to);
        best[node] = added[node] + max(best[2 * node], best[2 * node + 1]);
    }

public:
    vector<int> kennelsNeeded(vector<vector<int>>& stays) {
        vector<int> days;
        for (auto& s : stays) days.insert(days.end(), s.begin(), s.end());
        sort(days.begin(), days.end());
        days.erase(unique(days.begin(), days.end()), days.end());
        auto at = [&](int day) { return int(lower_bound(days.begin(), days.end(), day) - days.begin()); };

        int n = days.size();
        added.assign(4 * n, 0);
        best.assign(4 * n, 0);
        vector<int> answer;
        for (auto& s : stays) {
            add(1, 0, n, at(s[0]), at(s[1]));
            answer.push_back(best[1]);
        }
        return answer;
    }
};
