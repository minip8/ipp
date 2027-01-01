#include <bits/stdc++.h>
using namespace std;

class StormCalls {
    static constexpr int CALL = 4, SHUTTERS = 15;
    unordered_map<int, set<int>> calls;  // house -> connected houses

public:
    StormCalls() {}

    string addHouse(int house) { return calls.try_emplace(house).second ? "ok" : "house exists"; }

    string connect(int a, int b) {
        if (!calls.count(a) || !calls.count(b)) return "unknown house";
        if (a == b) return "same house";
        if (!calls[a].insert(b).second) return "already connected";
        calls[b].insert(a);
        return "ok";
    }

    vector<vector<int>> warn(vector<int>& starts) {
        struct Free {
            int minute, house;
            set<int>::iterator next;
        };
        unordered_map<int, int> warned;  // house -> when the first call to it ends
        queue<Free> free;                // houses looking for their next call, in order of time
        auto tell = [&](int house, int minute) {
            if (warned.try_emplace(house, minute).second) free.push({minute, house, calls[house].begin()});
        };
        for (int house : starts)
            if (calls.count(house)) tell(house, 0);
        vector<pair<int, int>> ready;
        while (!free.empty()) {
            auto [now, house, next] = free.front();
            free.pop();
            auto end = calls[house].end();
            while (next != end) {
                auto it = warned.find(*next);
                if (it == warned.end() || it->second > now) break;
                ++next;
            }
            if (next == end) {
                ready.push_back({now + SHUTTERS, house});
                continue;
            }
            int target = *next;
            free.push({now + CALL, house, ++next});
            tell(target, now + CALL);
        }
        sort(ready.begin(), ready.end());
        vector<vector<int>> result;
        for (auto [minute, house] : ready) result.push_back({house, minute});
        return result;
    }
};
