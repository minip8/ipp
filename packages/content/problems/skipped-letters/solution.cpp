#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    bool fits(string word, string label) {
        size_t at = 0, skip = 0;  // place in the word; the number being read
        for (char c : label) {
            if (isdigit((unsigned char)c)) {
                if (c == '0' && skip == 0) return false;
                skip = skip * 10 + (c - '0');
                if (at + skip > word.size()) return false;
            } else {
                at += skip;
                skip = 0;
                if (at == word.size() || word[at] != c) return false;
                at++;
            }
        }
        return at + skip == word.size();
    }
};
