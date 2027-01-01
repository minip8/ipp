#include <bits/stdc++.h>
using namespace std;

class ChestFreezers {
    struct Tub {
        int weight, id;
        long long goodUntil;
        bool operator<(const Tub& o) const { return weight != o.weight ? weight > o.weight : id < o.id; }
    };
    struct Freezer {
        vector<size_t> size;  // from the bottom layer up
        vector<set<Tub>> layer;
        int high = 0;  // all layers beneath this one are full
    };
    vector<Freezer> freezers;
    unordered_set<int> ids;

public:
    ChestFreezers(vector<int>& layers) {
        for (int n : layers) {
            Freezer f;
            size_t a = 1, b = 2;
            for (int i = 0; i < n; i++) {
                f.size.push_back(a);
                tie(a, b) = make_pair(b, a + b);
            }
            reverse(f.size.begin(), f.size.end());
            f.layer.resize(n);
            freezers.push_back(move(f));
        }
    }

    bool stow(int time, int freezer, int id, int weight, int keep) {
        if (freezer >= (int)freezers.size() || ids.count(id)) return false;
        Freezer& f = freezers[freezer];
        if (f.layer[f.high].size() == f.size[f.high]) {
            if (f.high + 1 == (int)f.size.size()) return false;
            f.high++;
        }
        f.layer[f.high].insert({weight, id, (long long)time + keep});
        ids.insert(id);
        return true;
    }

    vector<int> serve(int time, int freezer, int count) {
        vector<int> good;
        if (freezer >= (int)freezers.size()) return good;
        Freezer& f = freezers[freezer];
        while (count-- > 0 && !f.layer[f.high].empty()) {
            set<Tub>& top = f.layer[f.high];
            set<Tub>* from = &top;
            if (f.high > 0 && 2 * top.size() < f.size[f.high]) {
                set<Tub>& below = f.layer[f.high - 1];
                if (*below.begin() < *top.begin()) from = &below;
            }
            Tub taken = *from->begin();
            from->erase(from->begin());
            if (from != &top) from->insert(top.extract(prev(top.end())));
            if (top.empty() && f.high > 0) f.high--;
            ids.erase(taken.id);
            if (time <= taken.goodUntil) good.push_back(taken.id);
        }
        return good;
    }
};
