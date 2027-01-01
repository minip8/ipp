#include <bits/stdc++.h>
using namespace std;

class TimerService {
    struct Timer {
        int period;
        int version;
    };
    using Entry = tuple<int, int, int>;  // due, id, version

    unordered_map<int, Timer> running;
    priority_queue<Entry, vector<Entry>, greater<>> queue;  // may hold entries of stopped timers
    int versions = 0;

    void dropStale() {
        while (!queue.empty()) {
            auto [due, id, version] = queue.top();
            auto it = running.find(id);
            if (it != running.end() && it->second.version == version) return;
            queue.pop();
        }
    }

public:
    void start(int now, int id, int delay, int period) {
        running[id] = {period, ++versions};
        queue.push({now + delay, id, versions});
    }

    bool cancel(int id) { return running.erase(id) > 0; }

    int alarm() {
        dropStale();
        return queue.empty() ? -1 : get<0>(queue.top());
    }

    vector<int> interrupt(int now) {
        vector<int> fired;
        for (dropStale(); !queue.empty() && get<0>(queue.top()) <= now; dropStale()) {
            auto [due, id, version] = queue.top();
            queue.pop();
            fired.push_back(id);
            if (int period = running[id].period) queue.push({due + period, id, version});
            else running.erase(id);
        }
        return fired;
    }
};
