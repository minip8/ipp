#include <bits/stdc++.h>
using namespace std;

class HandPlan {
    int moveCount = 0;
    vector<int> finger;

public:
    HandPlan(vector<int>& keys, int span) : finger(keys.size()) {
        size_t start = 0;
        int low = keys[0], high = keys[0];
        auto close = [&](size_t end) {
            for (; start < end; start++) finger[start] = keys[start] - low;
        };
        for (size_t i = 0; i < keys.size(); i++) {
            int newLow = min(low, keys[i]), newHigh = max(high, keys[i]);
            if (newHigh - newLow >= span) {
                close(i);
                moveCount++;
                newLow = newHigh = keys[i];
            }
            low = newLow;
            high = newHigh;
        }
        close(keys.size());
    }

    int moves() { return moveCount; }

    vector<int> fingers() { return finger; }
};
