#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> countVisible(vector<int>& heights) {
        struct Entry {
            int height, last, count;  // last position with this height, fans in the stack up to here
        };
        vector<Entry> stack;  // heights strictly decreasing
        vector<int> seen;
        for (int i = 0; i < (int)heights.size(); i++) {
            int h = heights[i], same = 0;
            while (!stack.empty() && stack.back().height <= h) {
                if (stack.back().height == h) same = stack.back().count - (stack.size() > 1 ? stack[stack.size() - 2].count : 0);
                stack.pop_back();
            }
            int taller = stack.empty() ? -1 : stack.back().last;
            int beyond = stack.empty() ? 0 : stack.back().count;
            seen.push_back(i - taller - 1 + beyond);
            stack.push_back({h, i, beyond + same + 1});
        }
        return seen;
    }
};
