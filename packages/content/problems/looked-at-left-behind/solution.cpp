#include <bits/stdc++.h>
using namespace std;

class ShopFloor {
    struct Entry {
        int buys, looks, id;
        bool operator<(const Entry& o) const {
            long long mine = (long long)buys * o.looks, other = (long long)o.buys * looks;
            if (mine != other) return mine < other;
            if (looks != o.looks) return looks > o.looks;
            return id < o.id;
        }
    };
    unordered_map<int, int> parentOf;            // 0 for a department
    map<pair<int, int>, Entry> counts;           // (product, day)
    map<pair<int, int>, set<Entry>> rankings;    // (group, day) -> products with a look

    void record(int product, int day, int looks, int buys) {
        Entry& entry = counts.try_emplace({product, day}, Entry{0, 0, product}).first->second;
        Entry old = entry;
        entry.looks += looks;
        entry.buys += buys;
        if (!entry.looks) return;
        for (int group = parentOf[product]; group; group = parentOf[group]) {
            set<Entry>& ranking = rankings[{group, day}];
            if (old.looks) ranking.erase(old);
            ranking.insert(entry);
        }
    }

public:
    void addGroup(int id, int parent) { parentOf[id] = parent; }

    void addProduct(int id, int parent) { parentOf[id] = parent; }

    void look(int product, int day) { record(product, day, 1, 0); }

    void buy(int product, int day) { record(product, day, 0, 1); }

    vector<int> worst(int group, int day, int k) {
        vector<int> answer;
        auto it = rankings.find({group, day});
        if (it == rankings.end()) return answer;
        for (const Entry& entry : it->second) {
            if ((int)answer.size() == k) break;
            answer.push_back(entry.id);
        }
        return answer;
    }
};
