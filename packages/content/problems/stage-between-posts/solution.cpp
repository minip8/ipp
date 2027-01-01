#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string stagesThatFit(vector<vector<int>>& steps) {
        set<long long> posts;
        string answer;
        for (auto& s : steps) {
            long long x = s[1];
            if (s[0] == 0) {
                posts.insert(x);
            } else {
                long long r = s[2];
                auto first = posts.lower_bound(x - r);
                answer += first == posts.end() || *first > x + r ? '1' : '0';
            }
        }
        return answer;
    }
};
