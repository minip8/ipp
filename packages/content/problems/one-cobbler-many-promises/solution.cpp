#include <bits/stdc++.h>
using namespace std;

class Workbench {
    long long delay = 0;
    int onTime = 0;

public:
    Workbench(vector<vector<int>>& repairs) {
        sort(repairs.begin(), repairs.end(), [](auto& a, auto& b) { return a[1] < b[1]; });
        long long done = 0;            // when the work so far ends if nothing is given up
        priority_queue<int> accepted;  // minutes of the repairs kept on time
        long long work = 0;            // their sum
        for (auto& r : repairs) {
            done += r[0];
            delay = max(delay, done - r[1]);
            accepted.push(r[0]);
            work += r[0];
            if (work > r[1]) {
                work -= accepted.top();
                accepted.pop();
            }
        }
        onTime = accepted.size();
    }

    bool allOnTime() { return delay == 0; }
    long long worstDelay() { return delay; }
    int mostOnTime() { return onTime; }
};
