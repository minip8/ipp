#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long lightestLevelLoad(vector<int>& left, vector<int>& right) {
        auto [leftMin, leftEmpty] = weigh(left);
        auto [rightMin, rightEmpty] = weigh(right);
        if (leftMin < rightMin && !leftEmpty) return -1;
        if (rightMin < leftMin && !rightEmpty) return -1;
        return max(leftMin, rightMin);
    }

private:
    // The least the bag can weigh, and whether it has an empty pocket.
    static pair<long long, bool> weigh(const vector<int>& bag) {
        long long least = 0;
        bool empty = false;
        for (int w : bag) {
            least += max(w, 1);
            empty |= w == 0;
        }
        return {least, empty};
    }
};
