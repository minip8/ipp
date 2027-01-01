#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> serve(const function<vector<int>(const vector<vector<int>>&)>& nextTokens,
                              vector<vector<int>>& prompts, vector<int>& limits, int slots,
                              int stopToken, vector<vector<int>>& stopSequences) {
        int n = prompts.size(), waiting = 0;  // waiting: the next request without a slot
        vector<vector<int>> outputs(n);
        vector<int> active;  // the requests in a slot

        auto finished = [&](int i) {
            const vector<int>& out = outputs[i];
            if ((int)out.size() == limits[i] || out.back() == stopToken) return true;
            for (const vector<int>& stop : stopSequences) {
                if (stop.size() <= out.size() && equal(stop.rbegin(), stop.rend(), out.rbegin())) return true;
            }
            return false;
        };

        while (true) {
            for (; waiting < n && (int)active.size() < slots; waiting++) {
                if (limits[waiting] > 0) active.push_back(waiting);
            }
            if (active.empty()) return outputs;
            vector<vector<int>> batch;
            for (int i : active) {
                batch.push_back(prompts[i]);
                batch.back().insert(batch.back().end(), outputs[i].begin(), outputs[i].end());
            }
            vector<int> tokens = nextTokens(batch), still;
            for (size_t s = 0; s < active.size(); s++) {
                outputs[active[s]].push_back(tokens[s]);
                if (!finished(active[s])) still.push_back(active[s]);
            }
            active = still;
        }
    }
};
