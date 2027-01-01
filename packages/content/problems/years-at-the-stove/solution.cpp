#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fullYears(vector<vector<string>>& jobs, string today) {
        auto number = [&](const string& text) {
            const string& month = text == "now" ? today : text;
            return stoi(month.substr(0, 4)) * 12 + stoi(month.substr(5));
        };
        vector<pair<int, int>> spans;
        for (auto& job : jobs) spans.push_back({number(job[0]), number(job[1])});
        sort(spans.begin(), spans.end());
        int worked = 0, covered = -1;  // covered: the last month counted so far
        for (auto [first, last] : spans) {
            if (last <= covered) continue;
            worked += last - max(first, covered + 1) + 1;
            covered = last;
        }
        return worked / 12;
    }
};
