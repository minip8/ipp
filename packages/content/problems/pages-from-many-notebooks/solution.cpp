#include <bits/stdc++.h>
using namespace std;

class SightingPages {
    vector<vector<int>> books;

    size_t resumeAt(int w, const vector<int>& after) const {
        if (after.empty()) return 0;
        if (w == after[1]) return after[2] + 1;
        auto& b = books[w];
        // Lower watchers come before the cursor within its minute, higher ones after it.
        auto it = w < after[1] ? upper_bound(b.begin(), b.end(), after[0]) : lower_bound(b.begin(), b.end(), after[0]);
        return it - b.begin();
    }

public:
    SightingPages(vector<vector<int>>& notebooks) : books(notebooks) {}

    vector<vector<int>> page(vector<int>& after, int size) {
        priority_queue<array<int, 3>, vector<array<int, 3>>, greater<>> next;
        for (int w = 0; w < (int)books.size(); w++) {
            size_t line = resumeAt(w, after);
            if (line < books[w].size()) next.push({books[w][line], w, (int)line});
        }
        vector<vector<int>> out;
        while (!next.empty() && (int)out.size() < size) {
            auto [minute, w, line] = next.top();
            next.pop();
            out.push_back({minute, w, line});
            if (line + 1 < (int)books[w].size()) next.push({books[w][line + 1], w, line + 1});
        }
        return out;
    }
};
