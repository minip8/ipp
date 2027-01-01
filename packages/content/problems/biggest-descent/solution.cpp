#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Node {
        long long highest = -2e9, lowest = 2e9, descent = 0;  // the default is an empty range
    };

    static Node join(const Node& left, const Node& right) {
        return {max(left.highest, right.highest), min(left.lowest, right.lowest),
                max({left.descent, right.descent, left.highest - right.lowest})};
    }

public:
    vector<int> descents(vector<int>& heights, vector<vector<int>>& stages) {
        int size = 1;
        while (size < (int)heights.size()) size *= 2;
        vector<Node> tree(2 * size);
        for (size_t i = 0; i < heights.size(); i++) tree[size + i] = {heights[i], heights[i], 0};
        for (int i = size - 1; i > 0; i--) tree[i] = join(tree[2 * i], tree[2 * i + 1]);

        vector<int> answer;
        for (auto& stage : stages) {
            Node left, right;
            for (int lo = stage[0] + size, hi = stage[1] + size + 1; lo < hi; lo /= 2, hi /= 2) {
                if (lo & 1) left = join(left, tree[lo++]);
                if (hi & 1) right = join(tree[--hi], right);
            }
            answer.push_back((int)join(left, right).descent);
        }
        return answer;
    }
};
