#include <bits/stdc++.h>
using namespace std;

class RuleCache {
    int capacity;
    list<pair<int, int>> order;  // (key, value), least recently used first
    unordered_map<int, list<pair<int, int>>::iterator> entries;

public:
    RuleCache(int capacity) : capacity(capacity) {}

    int get(int key) {
        auto it = entries.find(key);
        if (it == entries.end()) return -1;
        order.splice(order.end(), order, it->second);
        return it->second->second;
    }

    // Returns the evicted key, or -1.
    int put(int key, int value) {
        auto it = entries.find(key);
        if (it != entries.end()) {
            it->second->second = value;
            order.splice(order.end(), order, it->second);
            return -1;
        }
        int evicted = -1;
        if ((int)entries.size() == capacity) {
            evicted = order.front().first;
            entries.erase(evicted);
            order.pop_front();
        }
        entries[key] = order.insert(order.end(), {key, value});
        return evicted;
    }

    void setRule(string rule) {
    }
};
