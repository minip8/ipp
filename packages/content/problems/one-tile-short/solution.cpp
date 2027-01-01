#include <bits/stdc++.h>
using namespace std;

class Solution {
    using Counts = array<int, 12>;  // two spare places, so that a run may start at 8 or 9 and fail there

    static bool allGroups(Counts left) {
        for (int tile = 1; tile <= 9; tile++) {
            // Three equal runs are also three groups of equal tiles, so 0, 1 or 2 runs are enough.
            int runs = left[tile] % 3;
            left[tile + 1] -= runs;
            left[tile + 2] -= runs;
            if (left[tile + 1] < 0 || left[tile + 2] < 0) return false;
        }
        return true;
    }

    static bool wins(const Counts& count) {
        for (int pair = 1; pair <= 9; pair++) {
            if (count[pair] < 2) continue;
            Counts left = count;
            left[pair] -= 2;
            if (allGroups(left)) return true;
        }
        return false;
    }

public:
    vector<int> winningDraws(vector<int>& hand) {
        Counts count{};
        for (int tile : hand) count[tile]++;
        vector<int> draws;
        for (int tile = 1; tile <= 9; tile++) {
            if (count[tile] == 4) continue;
            count[tile]++;
            if (wins(count)) draws.push_back(tile);
            count[tile]--;
        }
        return draws;
    }
};
