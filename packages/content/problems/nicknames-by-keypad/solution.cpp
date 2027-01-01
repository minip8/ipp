#include <bits/stdc++.h>
using namespace std;

class NicknameFinder {
    unordered_map<string, vector<string>> byDigits;

public:
    NicknameFinder(vector<string>& nicknames) {
        const string keys = "22233344455566677778889999";  // the key of each letter, a to z
        for (const string& name : nicknames) {
            string digits;
            for (char c : name) digits += keys[c - 'a'];
            byDigits[digits].push_back(name);
        }
    }

    vector<string> find(string digits) {
        auto it = byDigits.find(digits);
        return it == byDigits.end() ? vector<string>{} : it->second;
    }
};
