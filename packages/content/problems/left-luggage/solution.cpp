#include <bits/stdc++.h>
using namespace std;

class LuggageLockers {
    vector<int> sizes;
    int hold, issued = 0;
    array<priority_queue<int, vector<int>, greater<int>>, 11> free;  // size -> free locker numbers
    unordered_map<int, int> lockerOf;                                 // ticket that still works -> locker
    queue<pair<int, int>> expiries;                                   // (time, ticket), oldest first

    int release(int ticket) {
        auto it = lockerOf.find(ticket);
        if (it == lockerOf.end()) return -1;
        int locker = it->second;
        lockerOf.erase(it);
        free[sizes[locker]].push(locker);
        return locker;
    }

    void clearExpired(int time) {
        while (!expiries.empty() && expiries.front().first <= time) {
            release(expiries.front().second);
            expiries.pop();
        }
    }

public:
    LuggageLockers(vector<int>& sizes, int hold) : sizes(sizes), hold(hold) {
        for (int i = 0; i < (int)sizes.size(); i++) free[sizes[i]].push(i);
    }

    vector<int> store(int time, int size) {
        clearExpired(time);
        for (int s = size; s <= 10; s++) {
            if (free[s].empty()) continue;
            int locker = free[s].top();
            free[s].pop();
            lockerOf[++issued] = locker;
            expiries.push({time + hold, issued});  // at most 2 * 10^9, which fits
            return {locker, issued};
        }
        return {};
    }

    int collect(int time, int ticket) {
        clearExpired(time);
        return release(ticket);
    }
};
