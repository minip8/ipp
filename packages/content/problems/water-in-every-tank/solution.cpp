#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> dailyTotals(vector<vector<string>>& dates, vector<vector<int>>& levels) {
        map<pair<int, int>, long long> change;  // (month, day) -> how much the total changes
        long long total = 0;
        for (size_t i = 0; i < dates.size(); i++) {
            long long before = levels[i][0];
            total += before;
            for (size_t j = 0; j < dates[i].size(); j++) {
                const string& date = dates[i][j];
                size_t slash = date.find('/');
                change[{stoi(date.substr(0, slash)), stoi(date.substr(slash + 1))}] += levels[i][j] - before;
                before = levels[i][j];
            }
        }
        vector<long long> answer;
        for (auto& [date, by] : change) answer.push_back(total += by);
        return answer;
    }
};
