#include <bits/stdc++.h>
using namespace std;

class ExpiringCache {
    struct Entry {
        int value;
        int expires;
        list<int>::iterator place;
    };

    size_t capacity;
    unordered_map<int, Entry> entries;
    list<int> written;  // keys, longest ago first
    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<>> expiries;  // may hold replaced pairs

    void remove(int key) {
        auto it = entries.find(key);
        written.erase(it->second.place);
        entries.erase(it);
    }

    void dropExpired(int time) {
        while (!expiries.empty() && expiries.top().first <= time) {
            auto [expires, key] = expiries.top();
            expiries.pop();
            auto it = entries.find(key);
            if (it != entries.end() && it->second.expires == expires) remove(key);
        }
    }

public:
    ExpiringCache(int capacity) : capacity(capacity) {}

    int set(int time, int key, int value, int ttl) {
        dropExpired(time);
        int evicted = -1;
        if (entries.count(key)) {
            remove(key);
        } else if (entries.size() == capacity) {
            evicted = written.front();
            remove(evicted);
        }
        entries[key] = {value, time + ttl, written.insert(written.end(), key)};
        expiries.push({time + ttl, key});
        return evicted;
    }

    int get(int time, int key) {
        dropExpired(time);
        auto it = entries.find(key);
        return it == entries.end() ? -1 : it->second.value;
    }

    int size(int time) {
        dropExpired(time);
        return entries.size();
    }
};
