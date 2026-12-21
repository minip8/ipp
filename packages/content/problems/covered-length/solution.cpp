#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long coveredLength(vector<vector<int>>& intervals) {
        vector<pair<long long, long long>> v;
        for (auto& iv : intervals) v.push_back({iv[0], iv[1]});
        sort(v.begin(), v.end());
        long long total = 0, curStart = v[0].first, curEnd = v[0].second;
        for (size_t i = 1; i < v.size(); i++) {
            if (v[i].first > curEnd) {
                total += curEnd - curStart;
                curStart = v[i].first;
                curEnd = v[i].second;
            } else {
                curEnd = max(curEnd, v[i].second);
            }
        }
        return total + curEnd - curStart;
    }
};
