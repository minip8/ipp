#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<vector<vector<int>>> work;
    vector<vector<int>> fastestLeft;  // fastestLeft[g][s]: garment g from step s on, every step by its fastest tailor
    vector<int> next, ready;          // per garment: its next step, and when the previous one ends
    array<int, 3> freeAt;
    int best;
    set<vector<int>> visited;

    void search(int lastStart) {
        int finish = 0, chain = 0, load = 0;
        bool done = true;
        for (size_t g = 0; g < work.size(); g++) {
            finish = max(finish, ready[g]);
            chain = max(chain, ready[g] + fastestLeft[g][next[g]]);
            load += fastestLeft[g][next[g]];
            if (next[g] < (int)work[g].size()) done = false;
        }
        if (done) {
            best = min(best, finish);
            return;
        }
        for (int t : freeAt) load += t;
        if (max(chain, (load + 2) / 3) >= best) return;

        vector<int> state = next;
        state.insert(state.end(), ready.begin(), ready.end());
        state.insert(state.end(), freeAt.begin(), freeAt.end());
        state.push_back(lastStart);
        if (!visited.insert(state).second) return;

        vector<array<int, 4>> choices;  // end, start, garment, tailor
        for (int g = 0; g < (int)work.size(); g++) {
            if (next[g] == (int)work[g].size()) continue;
            for (int t = 0; t < 3; t++) {
                int start = max(ready[g], freeAt[t]);
                if (start >= lastStart) choices.push_back({start + work[g][next[g]][t], start, g, t});
            }
        }
        sort(choices.begin(), choices.end());
        for (auto [end, start, g, t] : choices) {
            int oldReady = ready[g], oldFree = freeAt[t];
            next[g]++;
            ready[g] = freeAt[t] = end;
            search(start);
            next[g]--;
            ready[g] = oldReady;
            freeAt[t] = oldFree;
        }
    }

public:
    int earliestFinish(vector<vector<vector<int>>>& garments) {
        work = garments;
        fastestLeft.clear();
        for (auto& steps : work) {
            vector<int> left(steps.size() + 1, 0);
            for (int s = (int)steps.size() - 1; s >= 0; s--) left[s] = left[s + 1] + *min_element(steps[s].begin(), steps[s].end());
            fastestLeft.push_back(left);
        }
        next.assign(work.size(), 0);
        ready.assign(work.size(), 0);
        freeAt = {0, 0, 0};
        best = INT_MAX;
        visited.clear();
        search(0);
        return best;
    }
};
