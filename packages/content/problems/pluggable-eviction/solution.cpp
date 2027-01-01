#include <bits/stdc++.h>
using namespace std;

struct Entry {
    int value;
    long long added, lastUse, uses;
};

// A rule ranks entries; the lowest rank is evicted. lastUse and added are unique, so there are no ties.
using Rank = pair<long long, long long>;
using Rule = Rank (*)(const Entry&);

const unordered_map<string, Rule> RULES = {
    {"lru", [](const Entry& e) { return Rank(e.lastUse, 0); }},
    {"lfu", [](const Entry& e) { return Rank(e.uses, e.lastUse); }},
    {"fifo", [](const Entry& e) { return Rank(e.added, 0); }},
};

class RuleCache {
    int capacity;
    long long clock = 0;
    Rule rank = RULES.at("lru");
    unordered_map<int, Entry> entries;
    set<pair<Rank, int>> order;  // (rank, key) of every entry

    void use(int key, Entry& e) {
        order.erase({rank(e), key});
        e.lastUse = ++clock;
        e.uses++;
        order.insert({rank(e), key});
    }

public:
    RuleCache(int capacity) : capacity(capacity) {}

    int get(int key) {
        auto it = entries.find(key);
        if (it == entries.end()) return -1;
        use(key, it->second);
        return it->second.value;
    }

    int put(int key, int value) {
        auto it = entries.find(key);
        if (it != entries.end()) {
            it->second.value = value;
            use(key, it->second);
            return -1;
        }
        int evicted = -1;
        if ((int)entries.size() == capacity) {
            evicted = order.begin()->second;
            order.erase(order.begin());
            entries.erase(evicted);
        }
        ++clock;
        Entry& e = entries[key] = {value, clock, clock, 1};
        order.insert({rank(e), key});
        return evicted;
    }

    void setRule(string rule) {
        rank = RULES.at(rule);
        order.clear();
        for (auto& [key, e] : entries) order.insert({rank(e), key});
    }
};
