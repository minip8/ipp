#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Node {
        string name;
        int parent, depth, count = 0;
        unordered_map<string, int> children;
    };

public:
    vector<string> hottestPath(vector<string>& trace) {
        vector<Node> nodes;
        nodes.push_back({"", -1, 0, 0, {}});
        int at = 0, best = 0;
        for (const string& line : trace) {
            if (line[0] == '<') {
                at = nodes[at].parent;
                continue;
            }
            string name = line.substr(2);
            auto [child, isNew] = nodes[at].children.try_emplace(name, (int)nodes.size());
            int next = child->second;
            if (isNew) nodes.push_back({name, at, nodes[at].depth + 1, 0, {}});
            nodes[next].count++;
            at = next;
        }
        auto rank = [&](int i) { return make_tuple(nodes[i].count, nodes[i].depth, -i); };
        for (int i = 1; i < (int)nodes.size(); i++)
            if (rank(i) > rank(best)) best = i;
        vector<string> path;
        for (; best > 0; best = nodes[best].parent) path.push_back(nodes[best].name);
        reverse(path.begin(), path.end());
        return path;
    }
};
