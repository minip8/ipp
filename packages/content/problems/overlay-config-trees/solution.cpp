#include <bits/stdc++.h>
using namespace std;

class Solution {
    using Tree = vector<vector<int>>;

    static int rootOf(const Tree& tree) {
        vector<bool> isChild(tree.size(), false);
        for (auto& row : tree) {
            for (size_t i = 2; i < row.size(); i++) isChild[row[i]] = true;
        }
        return find(isChild.begin(), isChild.end(), false) - isChild.begin();
    }

public:
    vector<vector<int>> overlay(vector<vector<int>>& base, vector<vector<int>>& patch) {
        int baseRoot = rootOf(base), patchRoot = rootOf(patch);
        if (base[baseRoot][0] != patch[patchRoot][0]) return {};

        const vector<int> none = {0, 0};
        vector<vector<int>> out;
        vector<pair<int, int>> todo = {{baseRoot, patchRoot}};  // rows of one result node, -1 if absent
        while (!todo.empty()) {
            auto [b, p] = todo.back();
            todo.pop_back();
            const vector<int>& top = p >= 0 ? patch[p] : base[b];
            out.push_back({top[0], top[1]});

            const vector<int>& baseRow = b >= 0 ? base[b] : none;
            const vector<int>& patchRow = p >= 0 ? patch[p] : none;
            vector<pair<int, int>> children;
            unordered_map<int, int> place;  // key -> position in children
            for (size_t i = 2; i < baseRow.size(); i++) {
                if (p >= 0) place[base[baseRow[i]][0]] = children.size();
                children.push_back({baseRow[i], -1});
            }
            for (size_t i = 2; i < patchRow.size(); i++) {
                auto it = place.find(patch[patchRow[i]][0]);
                if (it != place.end()) children[it->second].second = patchRow[i];
                else children.push_back({-1, patchRow[i]});
            }
            todo.insert(todo.end(), children.rbegin(), children.rend());
        }
        return out;
    }
};
