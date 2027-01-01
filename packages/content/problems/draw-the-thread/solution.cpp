#include <bits/stdc++.h>
using namespace std;

class Solution {
    unordered_map<int, vector<int>> replies;  // parent id -> indices of posts, in order
    vector<string> lines;

    void draw(vector<vector<int>>& posts, vector<string>& authors, int parent, const string& prefix) {
        auto it = replies.find(parent);
        if (it == replies.end()) return;
        for (int i : it->second) {
            bool last = i == it->second.back();
            if (parent == 0) {
                lines.push_back(authors[i]);
                draw(posts, authors, posts[i][0], "");
            } else {
                lines.push_back(prefix + (last ? "'-- " : "|-- ") + authors[i]);
                draw(posts, authors, posts[i][0], prefix + (last ? "    " : "|   "));
            }
        }
    }

public:
    vector<string> drawThread(vector<vector<int>>& posts, vector<string>& authors) {
        unordered_set<int> ids;
        for (auto& p : posts) ids.insert(p[0]);
        vector<int> order(posts.size());
        iota(order.begin(), order.end(), 0);
        sort(order.begin(), order.end(), [&](int a, int b) {
            return pair(posts[a][2], posts[a][0]) < pair(posts[b][2], posts[b][0]);
        });
        replies.clear();
        lines.clear();
        for (int i : order) replies[ids.count(posts[i][1]) ? posts[i][1] : 0].push_back(i);
        draw(posts, authors, 0, "");
        return lines;
    }
};
