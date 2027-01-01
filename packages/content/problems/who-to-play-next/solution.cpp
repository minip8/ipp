#include <bits/stdc++.h>
using namespace std;

class ChessClub {
    vector<unordered_set<int>> opponents;

public:
    ChessClub(int members, vector<vector<int>>& pairs) : opponents(members) {
        for (auto& p : pairs) play(p[0], p[1]);
    }

    bool play(int a, int b) {
        if (a == b || !opponents[a].insert(b).second) return false;
        opponents[b].insert(a);
        return true;
    }

    int shared(int a, int b) {
        if (opponents[a].size() > opponents[b].size()) swap(a, b);
        int both = 0;
        for (int other : opponents[a]) both += opponents[b].count(other);
        return both;
    }

    vector<int> suggest(int member, int count) {
        const unordered_set<int>& played = opponents[member];
        unordered_map<int, int> score;  // somebody is reached once per shared opponent
        for (int middle : played)
            for (int other : opponents[middle])
                if (other != member && !played.count(other)) score[other]++;
        vector<pair<int, int>> found;
        for (auto& [other, n] : score) found.push_back({-n, other});
        size_t keep = min(found.size(), (size_t)count);
        partial_sort(found.begin(), found.begin() + keep, found.end());
        vector<int> best;
        for (size_t i = 0; i < keep; i++) best.push_back(found[i].second);
        return best;
    }
};
