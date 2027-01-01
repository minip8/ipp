#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<bool> withoutRepeat(vector<int>& played, vector<vector<int>>& ranges) {
        unordered_map<int, int> after;  // song -> position after its last one so far
        vector<int> start(played.size());  // smallest first for which [first, i] has no repeat
        int first = 0;
        for (int i = 0; i < (int)played.size(); i++) {
            int& next = after[played[i]];
            first = max(first, next);
            next = i + 1;
            start[i] = first;
        }
        vector<bool> answer;
        for (auto& r : ranges) answer.push_back(r[0] >= start[r[1]]);
        return answer;
    }
};
