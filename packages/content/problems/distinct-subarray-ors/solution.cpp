#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countDistinctOrs(vector<int>& nums) {
        unordered_set<int> seen;
        vector<int> cur, next;  // ORs of the subarrays ending at the current index (at most ~31)
        for (int x : nums) {
            next.clear();
            next.push_back(x);
            for (int v : cur) {
                int w = v | x;
                if (w != next.back()) next.push_back(w);  // values are increasing: dedupe in place
            }
            swap(cur, next);
            seen.insert(cur.begin(), cur.end());
        }
        return (int)seen.size();
    }
};
