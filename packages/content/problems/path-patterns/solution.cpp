#include <bits/stdc++.h>
using namespace std;

class Solution {
    // The options of each part in order, or nothing if the pattern is not well formed.
    optional<vector<vector<string>>> read(const string& pattern) {
        vector<vector<string>> parts{{""}};
        bool inside = false;
        for (char c : pattern) {
            if (c == '[') {
                if (inside) return nullopt;
                inside = true;
                parts.push_back({""});
            } else if (c == ']') {
                if (!inside || parts.back().size() < 2) return nullopt;
                inside = false;
                parts.push_back({""});
            } else if (c == '|' && inside) {
                parts.back().push_back("");
            } else {
                parts.back().back() += c;
            }
        }
        if (inside) return nullopt;
        return parts;
    }

public:
    vector<string> expandPattern(string pattern) {
        auto parts = read(pattern);
        if (!parts) return {pattern};
        vector<string> paths{""};
        for (auto& options : *parts) {
            vector<string> longer;
            for (auto& path : paths)
                for (auto& option : options) longer.push_back(path + option);
            paths = move(longer);
        }
        return paths;
    }
};
