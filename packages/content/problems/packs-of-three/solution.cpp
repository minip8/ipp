#include <bits/stdc++.h>
using namespace std;

class PearPacker {
    int d;
    multiset<int> tray;

public:
    PearPacker(int d) : d(d) {}

    vector<int> add(int weight) {
        auto first = tray.insert(weight);
        // A pack must contain the new pear, so it starts at most two places before it.
        int windows = 1;
        while (windows < 3 && first != tray.begin()) {
            --first;
            windows++;
        }
        for (; windows > 0; windows--, ++first) {
            auto middle = next(first);
            if (middle == tray.end()) break;
            auto last = next(middle);
            if (last == tray.end()) break;
            if (*last - *first <= d) {
                vector<int> pack = {*first, *middle, *last};
                tray.erase(first, next(last));
                return pack;
            }
        }
        return {};
    }
};
