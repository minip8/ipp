#include <bits/stdc++.h>
using namespace std;

class Solution {
    map<vector<int>, int> numbers;  // sorted shape numbers of the children -> shape number

    struct Tree {
        vector<vector<int>> children;
        vector<int> shape;
    };

    int number(vector<int> childShapes) {
        sort(childShapes.begin(), childShapes.end());
        return numbers.emplace(move(childShapes), (int)numbers.size()).first->second;
    }

    int visit(Tree& tree, int node) {
        vector<int> childShapes;
        for (int child : tree.children[node]) childShapes.push_back(visit(tree, child));
        return tree.shape[node] = number(move(childShapes));
    }

    Tree read(const vector<int>& parent) {
        int n = parent.size(), root = 0;
        Tree tree{vector<vector<int>>(n), vector<int>(n)};
        for (int i = 0; i < n; i++) {
            if (parent[i] < 0) root = i;
            else tree.children[parent[i]].push_back(i);
        }
        visit(tree, root);
        return tree;
    }

public:
    int countTrees(vector<int>& garden, vector<int>& donor) {
        Tree from = read(donor), tree = read(garden);
        set<int> cuttings(from.shape.begin(), from.shape.end()), results;
        for (int leaf = 0; leaf < (int)garden.size(); leaf++) {
            if (!tree.children[leaf].empty()) continue;
            for (int cutting : cuttings) {
                int node = leaf, now = number({cutting});
                while (garden[node] >= 0) {
                    int up = garden[node];
                    vector<int> childShapes{now};
                    for (int child : tree.children[up])
                        if (child != node) childShapes.push_back(tree.shape[child]);
                    now = number(move(childShapes));
                    node = up;
                }
                results.insert(now);
            }
        }
        return results.size();
    }
};
