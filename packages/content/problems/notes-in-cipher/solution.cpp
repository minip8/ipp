#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> readNotes(string key, string page) {
        array<char, 256> original;
        iota(original.begin(), original.end(), 0);
        for (int i = 0; i < 26; i++) {
            original[(unsigned char)key[i]] = 'a' + i;
            original[key[i] - 'a' + 'A'] = 'A' + i;
        }
        vector<string> notes;
        vector<int> open = {-1};
        for (char c : page) {
            if (c == '[') {
                notes.push_back(to_string(open.back()) + ":");
                open.push_back(notes.size() - 1);
            } else if (c == ']') {
                open.pop_back();
            } else {
                notes.back() += original[(unsigned char)c];  // text comes before the notes below
            }
        }
        return notes;
    }
};
