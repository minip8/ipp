#include <bits/stdc++.h>
using namespace std;

class BreadShelves {
    using Key = pair<long long, int>;  // (-time at which it turns stale, id): freshest first

    struct Loaf {
        int shelf;
        long long stale, gone;
    };

    int shelves;
    vector<set<Key>> on;
    vector<int> fresh;
    unordered_map<int, Loaf> loaves;
    set<pair<long long, int>> turning, leaving;  // (time, id)

    void advance(long long time) {
        while (!turning.empty() && turning.begin()->first <= time) {
            fresh[loaves[turning.begin()->second].shelf]--;
            turning.erase(turning.begin());
        }
        while (!leaving.empty() && leaving.begin()->first <= time) {
            int id = leaving.begin()->second;
            take(id);
            forget(id);
        }
    }

    bool isFresh(int id) { return turning.count({loaves[id].stale, id}) > 0; }

    void take(int id) {
        Loaf& l = loaves[id];
        on[l.shelf].erase({-l.stale, id});
        fresh[l.shelf] -= isFresh(id);
    }

    void put(int id, int shelf) {
        Loaf& l = loaves[id];
        l.shelf = shelf;
        on[shelf].insert({-l.stale, id});
        fresh[shelf] += isFresh(id);
    }

    void forget(int id) {
        Loaf& l = loaves[id];
        turning.erase({l.stale, id});
        leaving.erase({l.gone, id});
        loaves.erase(id);
    }

public:
    BreadShelves(int shelves) : shelves(shelves), on(shelves + 1), fresh(shelves + 1) {}

    bool shelve(int time, int id, int keep) {
        advance(time);
        if (loaves.count(id)) return false;
        int shelf = 1;
        while (shelf <= shelves && on[shelf].size() == size_t{1} << shelf) shelf++;
        if (shelf > shelves) return false;
        loaves[id] = {shelf, 1LL * time + keep, time + 2LL * keep};
        turning.insert({loaves[id].stale, id});
        leaving.insert({loaves[id].gone, id});
        put(id, shelf);
        return true;
    }

    vector<string> sell(int time, int count) {
        advance(time);
        for (int s = 1; s < shelves; s++)
            while (2 * size_t(fresh[s]) < on[s].size() && fresh[s + 1]) {
                int back = on[s].rbegin()->second, forward = on[s + 1].begin()->second;
                take(back);
                take(forward);
                put(back, s + 1);
                put(forward, s);
            }

        vector<string> sold;
        while ((int)sold.size() < count) {
            int gap = 0;
            for (int s = 1; s <= shelves; s++) {
                if (on[s].empty()) continue;
                int id = on[s].begin()->second;
                take(id);
                if (gap) {
                    put(id, gap);
                } else {
                    sold.push_back(to_string(id) + (isFresh(id) ? ":fresh" : ":stale"));
                    forget(id);
                }
                gap = s;
            }
            if (!gap) break;
        }
        return sold;
    }
};
