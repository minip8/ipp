#include <bits/stdc++.h>
using namespace std;

class Solution {
    static vector<pair<char, int>> runsOf(const string& s) {
        vector<pair<char, int>> runs;
        for (char c : s) {
            if (runs.empty() || runs.back().first != c) runs.push_back({c, 0});
            runs.back().second++;
        }
        return runs;
    }

public:
    vector<string> possibleWords(string typed, vector<string>& dictionary) {
        auto screen = runsOf(typed);
        vector<string> possible;
        unordered_set<string> seen;
        for (const string& word : dictionary) {
            auto runs = runsOf(word);
            if (runs.size() != screen.size()) continue;
            bool fits = true;
            for (size_t i = 0; i < runs.size() && fits; i++)
                fits = runs[i].first == screen[i].first && runs[i].second <= screen[i].second;
            if (fits && seen.insert(word).second) possible.push_back(word);
        }
        return possible;
    }
};
