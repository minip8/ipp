#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<pair<int, int>> sets;  // (letters, index of the word)
    vector<int> later;            // all letters of the sets from i on
    vector<unordered_set<int>> seen;
    vector<int> chosen, best;
    int bestTiles = 0;

    // Taking a word is tried before leaving it out, so choices come up in the order of the tie rule.
    void search(size_t i, int used) {
        int tiles = __builtin_popcount(used);
        if (tiles > bestTiles) {
            bestTiles = tiles;
            best = chosen;
        }
        if (i == sets.size() || tiles + __builtin_popcount(later[i] & ~used) <= bestTiles) return;
        if (!seen[i].insert(used).second) return;
        auto [letters, index] = sets[i];
        if (!(letters & used)) {
            chosen.push_back(index);
            search(i + 1, used | letters);
            chosen.pop_back();
        }
        search(i + 1, used);
    }

public:
    vector<int> chooseWords(vector<string>& words) {
        unordered_set<int> known;
        for (int i = 0; i < (int)words.size(); i++) {
            int letters = 0;
            for (char c : words[i]) letters |= 1 << (c - 'a');
            if (__builtin_popcount(letters) == (int)words[i].size() && known.insert(letters).second)
                sets.push_back({letters, i});
        }
        later.assign(sets.size() + 1, 0);
        for (int i = (int)sets.size() - 1; i >= 0; i--) later[i] = later[i + 1] | sets[i].first;
        seen.resize(sets.size());
        search(0, 0);
        return best;
    }
};
