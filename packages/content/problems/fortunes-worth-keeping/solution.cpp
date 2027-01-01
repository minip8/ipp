#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> bestFortunes(vector<vector<int>>& cost, int start, int end, int width, int rounds) {
        // A text is stored as {total, words...}. Drafts stay in order of their words, so that an
        // index can stand for the text when totals are equal.
        vector<vector<int>> drafts = {{0, start}}, finished;
        for (int round = 0; round < rounds && !drafts.empty(); round++) {
            vector<array<int, 3>> options;  // total, draft, word
            for (int i = 0; i < (int)drafts.size(); i++) {
                auto& steps = cost[drafts[i].back()];
                for (int word = 0; word < (int)steps.size(); word++)
                    if (steps[word] >= 0) options.push_back({drafts[i][0] + steps[word], i, word});
            }
            size_t keep = min(options.size(), (size_t)width);
            partial_sort(options.begin(), options.begin() + keep, options.end());
            options.resize(keep);
            sort(options.begin(), options.end(),
                 [](auto& a, auto& b) { return tie(a[1], a[2]) < tie(b[1], b[2]); });

            vector<vector<int>> next;
            for (auto& [total, i, word] : options) {
                vector<int> text = drafts[i];
                text[0] = total;
                text.push_back(word);
                (word == end ? finished : next).push_back(move(text));
            }
            drafts = move(next);
        }
        sort(finished.begin(), finished.end());
        if ((int)finished.size() > width) finished.resize(width);
        return finished;
    }
};
