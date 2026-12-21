#include <bits/stdc++.h>
using namespace std;

class RoundRobinIterator {
    vector<vector<int>> lists;
    deque<pair<int, int>> cursors;  // (list, position) of the lists still in the rotation

public:
    RoundRobinIterator(vector<vector<int>>& lists) : lists(lists) {
        for (int i = 0; i < (int)this->lists.size(); i++)
            if (!this->lists[i].empty()) cursors.push_back({i, 0});
    }

    bool hasNext() { return !cursors.empty(); }

    int peek() { return lists[cursors.front().first][cursors.front().second]; }

    int next() {
        auto [i, pos] = cursors.front();
        cursors.pop_front();
        if (pos + 1 < (int)lists[i].size()) cursors.push_back({i, pos + 1});
        return lists[i][pos];
    }
};
