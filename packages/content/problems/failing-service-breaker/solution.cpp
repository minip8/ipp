#include <bits/stdc++.h>
using namespace std;

class Breaker {
    int limit, window, cooldown;
    bool closed = true, trial = false;  // trial: one is under way
    int openedAt = 0;
    int period = 0;         // goes up whenever the breaker opens or closes
    queue<int> failures;    // times, in the current closed period
    vector<int> periodOf;   // by call id - 1

    void open(int time) {
        closed = trial = false;
        openedAt = time;
        period++;
        failures = {};
    }

public:
    Breaker(int limit, int window, int cooldown) : limit(limit), window(window), cooldown(cooldown) {}

    int start(int time) {
        if (!closed) {
            if (trial || time < openedAt + cooldown) return 0;
            trial = true;
        }
        periodOf.push_back(period);
        return (int)periodOf.size();
    }

    void finish(int id, int time, bool ok) {
        if (periodOf[id - 1] != period) return;
        if (!closed) {
            if (!ok) return open(time);
            closed = true;
            trial = false;
            period++;
        } else if (!ok) {
            while (!failures.empty() && failures.front() <= time - window) failures.pop();
            failures.push(time);
            if ((int)failures.size() >= limit) open(time);
        }
    }

    string state(int time) {
        if (closed) return "closed";
        return time < openedAt + cooldown ? "open" : "half-open";
    }
};
