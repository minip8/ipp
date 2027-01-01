#include <bits/stdc++.h>
using namespace std;

class Solution {
    using Counts = array<int, 10>;  // crates of each weight
    vector<int> crates;
    map<pair<int, Counts>, int> memo;  // crates arrived so far, crates on the quay -> boats

    int best(Counts& quay, int arrived) {
        auto seen = memo.find({arrived, quay});
        if (seen != memo.end()) return seen->second;
        int most = 0;
        for (int a = 1; a <= 9; a++)
            for (int b = a; b <= 9; b++) {
                int c = 15 - a - b;
                if (c < b || c > 9) continue;
                Counts left = quay;
                left[a]--, left[b]--, left[c]--;
                if (left[a] < 0 || left[b] < 0 || left[c] < 0) continue;
                int next = min<int>(arrived + 3, crates.size());
                for (int i = arrived; i < next; i++) left[crates[i]]++;
                most = max(most, 1 + best(left, next));
            }
        return memo[{arrived, quay}] = most;
    }

public:
    int mostBoats(vector<int>& crates, int room) {
        this->crates = crates;
        memo.clear();
        int arrived = min<int>(room, crates.size());
        Counts quay{};
        for (int i = 0; i < arrived; i++) quay[crates[i]]++;
        return best(quay, arrived);
    }
};
