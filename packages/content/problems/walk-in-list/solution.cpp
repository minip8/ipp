#include <bits/stdc++.h>
using namespace std;

class WalkInList {
    struct Group {
        int id, size, arrival;
    };
    static constexpr int kMaxSize = 20;
    array<list<Group>, kMaxSize + 1> queues;  // by size, each in order of arrival
    unordered_map<int, list<Group>::iterator> waiting;
    int arrivals = 0;

public:
    WalkInList() {}

    bool join(int id, int size) {
        if (waiting.count(id)) return false;
        queues[size].push_back({id, size, arrivals++});
        waiting[id] = prev(queues[size].end());
        return true;
    }

    bool leave(int id) {
        auto it = waiting.find(id);
        if (it == waiting.end()) return false;
        queues[it->second->size].erase(it->second);
        waiting.erase(it);
        return true;
    }

    int seat(int capacity) {
        const Group* first = nullptr;
        for (int size = 1; size <= capacity; size++) {
            if (queues[size].empty()) continue;
            const Group& front = queues[size].front();
            if (!first || front.arrival < first->arrival) first = &front;
        }
        if (!first) return -1;
        int id = first->id;
        leave(id);
        return id;
    }
};
