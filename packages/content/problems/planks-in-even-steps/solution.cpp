#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> countSteps(vector<vector<int>>& events, int step) {
        unordered_map<long long, long long> count;
        auto at = [&](long long length) {
            auto it = count.find(length);
            return it == count.end() ? 0LL : it->second;
        };
        vector<long long> answer;
        long long total = 0, s = step;
        for (auto& e : events) {
            long long x = e[0], k = at(x);
            bool added = e[1] == 1;
            if (s == 0) {
                total += added ? k * (k - 1) / 2 : -(k * (k - 1) * (k - 2) / 6);
            } else if (added || k > 0) {
                long long below = at(x - s), above = at(x + s);
                long long with = above * at(x + 2 * s) + below * above + at(x - 2 * s) * below;
                total += added ? with : -k * with;
            }
            if (added) count[x] = k + 1;
            else count.erase(x);
            answer.push_back(total);
        }
        return answer;
    }
};
