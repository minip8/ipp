#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> missingTools(vector<vector<int>>& reports) {
        vector<int> order(reports.size());
        iota(order.begin(), order.end(), 0);
        sort(order.begin(), order.end(), [&](int a, int b) { return reports[a][0] > reports[b][0]; });

        unordered_map<int, int> nextReport;  // van -> day of the report after the current one
        unordered_set<int> seen;
        vector<vector<int>> missing;
        for (int i : order) {  // newest day first, so the first sighting met is a tool's last
            auto& r = reports[i];
            int day = r[0], van = r[1];
            auto next = nextReport.find(van);
            for (size_t k = 2; k < r.size(); k++)
                if (seen.insert(r[k]).second && next != nextReport.end()) missing.push_back({r[k], van, next->second});
            nextReport[van] = day;
        }
        sort(missing.begin(), missing.end());
        return missing;
    }
};
