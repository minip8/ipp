#include <bits/stdc++.h>
using namespace std;

class NextWords {
    struct Successors {
        vector<string> ranked;
        vector<int> upTo;  // sightings of ranked[0..i] together
    };
    unordered_map<string, Successors> after;

public:
    NextWords(vector<string>& sentences) {
        unordered_map<string, unordered_map<string, int>> counts;
        for (auto& sentence : sentences) {
            istringstream in(sentence);
            string previous, word;
            in >> previous;
            while (in >> word) {
                counts[previous][word]++;
                previous = word;
            }
        }
        for (auto& [word, seen] : counts) {
            vector<pair<int, string>> order;
            for (auto& [next, count] : seen) order.push_back({-count, next});
            sort(order.begin(), order.end());
            Successors& s = after[word];
            int total = 0;
            for (auto& [minusCount, next] : order) {
                s.ranked.push_back(next);
                s.upTo.push_back(total -= minusCount);
            }
        }
    }

    string predict(string word) {
        auto it = after.find(word);
        return it == after.end() ? "" : it->second.ranked[0];
    }

    vector<string> top(string word, int k) {
        auto it = after.find(word);
        if (it == after.end()) return {};
        auto& ranked = it->second.ranked;
        return {ranked.begin(), ranked.begin() + min<size_t>(k, ranked.size())};
    }

    string sample(string word, int r) {
        auto it = after.find(word);
        if (it == after.end()) return "";
        auto& [ranked, upTo] = it->second;
        return ranked[upper_bound(upTo.begin(), upTo.end(), r % upTo.back()) - upTo.begin()];
    }
};
