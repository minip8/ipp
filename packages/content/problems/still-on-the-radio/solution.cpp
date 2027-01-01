#include <bits/stdc++.h>
using namespace std;

class RadioDesk {
    int silence;
    int last = 0;                  // who got the previous job
    unordered_map<int, int> heard; // enlisted rider -> latest call, -1 before the first
    set<int> reachable;
    queue<pair<int, int>> calls;   // (time, rider), oldest first

public:
    RadioDesk(int silence) : silence(silence) {}

    bool enlist(int rider) { return heard.emplace(rider, -1).second; }

    bool callIn(int rider, int time) {
        auto it = heard.find(rider);
        if (it == heard.end()) return false;
        it->second = time;
        reachable.insert(rider);
        calls.push({time, rider});
        return true;
    }

    int assign(int time) {
        while (!calls.empty() && calls.front().first < time - silence) {
            auto [at, rider] = calls.front();
            calls.pop();
            if (heard[rider] == at) reachable.erase(rider);  // no later call
        }
        if (reachable.empty()) return -1;
        auto it = reachable.upper_bound(last);
        if (it == reachable.end()) it = reachable.begin();
        return last = *it;
    }
};
