#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countSpellings(string word, vector<string>& symbols) {
        const int MOD = 1'000'000'007;
        bool one[26] = {}, two[26][26] = {};
        auto index = [](char c) { return tolower(static_cast<unsigned char>(c)) - 'a'; };
        for (auto& s : symbols) {
            if (s.size() == 1) one[index(s[0])] = true;
            else two[index(s[0])][index(s[1])] = true;
        }
        int before = 0, ways = 1;  // spellings of the prefixes one letter shorter and of the current length
        for (size_t i = 0; i < word.size(); i++) {
            int longer = one[index(word[i])] ? ways : 0;
            if (i > 0 && two[index(word[i - 1])][index(word[i])]) longer = (longer + before) % MOD;
            before = ways;
            ways = longer;
        }
        return ways;
    }
};
