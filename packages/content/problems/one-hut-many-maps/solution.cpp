#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<int> parent;

    int find(int i) {
        while (parent[i] != i) i = parent[i] = parent[parent[i]];
        return i;
    }

public:
    vector<vector<int>> groupListings(vector<string>& names, vector<vector<int>>& spots, int minScore, int maxDistance) {
        int n = names.size();
        unordered_map<string, int> wordId;
        vector<vector<int>> words(n);  // sorted ids of the different words of each name
        for (int i = 0; i < n; i++) {
            istringstream in(names[i]);
            for (string word; in >> word;) words[i].push_back(wordId.emplace(word, wordId.size()).first->second);
            sort(words[i].begin(), words[i].end());
            words[i].erase(unique(words[i].begin(), words[i].end()), words[i].end());
        }
        parent.resize(n);
        iota(parent.begin(), parent.end(), 0);

        long long limit = 1LL * maxDistance * maxDistance;
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < i; j++) {
                long long dx = spots[i][0] - spots[j][0], dy = spots[i][1] - spots[j][1];
                if (dx * dx + dy * dy > limit) continue;
                int common = 0;
                for (int w : words[i]) common += binary_search(words[j].begin(), words[j].end(), w);
                int all = words[i].size() + words[j].size() - common;
                if (100 * common > minScore * all) parent[find(i)] = find(j);
            }
        }

        vector<vector<int>> groups;
        vector<int> groupOf(n, -1);  // root -> index in groups
        for (int i = 0; i < n; i++) {
            int root = find(i);
            if (groupOf[root] < 0) {
                groupOf[root] = groups.size();
                groups.push_back({});
            }
            groups[groupOf[root]].push_back(i);
        }
        return groups;
    }
};
