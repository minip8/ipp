#include <bits/stdc++.h>
using namespace std;

class LiftGate {
    list<int> singles;  // passes with one ride, earliest first
    unordered_map<int, list<int>::iterator> place;  // singles.end() after the second ride

public:
    LiftGate() {}

    void scan(vector<int>& passes) {
        for (int pass : passes) {
            auto it = place.find(pass);
            if (it == place.end()) {
                place[pass] = singles.insert(singles.end(), pass);
            } else if (it->second != singles.end()) {
                singles.erase(it->second);
                it->second = singles.end();
            }
        }
    }

    int first() { return singles.empty() ? -1 : singles.front(); }
};
