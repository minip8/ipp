#include <bits/stdc++.h>
using namespace std;

class Hailstone {
    unordered_map<long long, int> known{{1, 0}};  // number -> steps to 1

public:
    Hailstone() {}

    int steps(int n) {
        if (n < 1) return -1;
        vector<long long> path;
        long long at = n;
        auto it = known.find(at);
        while (it == known.end()) {
            path.push_back(at);
            at = at % 2 ? 3 * at + 1 : at / 2;
            it = known.find(at);
        }
        int count = it->second;
        for (size_t i = path.size(); i-- > 0;) known[path[i]] = ++count;
        return count;
    }

    int longest(int first, int last) {
        int best = first, most = -1;
        for (int n = first; n <= last; n++) {
            int count = steps(n);
            if (count > most) {
                most = count;
                best = n;
            }
        }
        return best;
    }
};
