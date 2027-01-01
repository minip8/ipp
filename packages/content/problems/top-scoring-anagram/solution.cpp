#include <bits/stdc++.h>
using namespace std;

class AnagramBook {
    unordered_map<string, pair<int, string>> top;  // sorted letters -> (score, word)

    static string keyOf(string word) {
        sort(word.begin(), word.end());
        return word;
    }

public:
    AnagramBook(vector<string>& words, vector<int>& points) {
        for (const string& word : words) {
            int score = 0;
            for (size_t i = 0; i < word.size(); i++) score += (int)(i + 1) * points[word[i] - 'a'];
            auto [it, added] = top.try_emplace(keyOf(word), score, word);
            auto& [bestScore, bestWord] = it->second;
            if (!added && (score > bestScore || (score == bestScore && word < bestWord))) it->second = {score, word};
        }
    }

    string best(string letters) {
        auto it = top.find(keyOf(letters));
        return it == top.end() ? "" : it->second.second;
    }
};
