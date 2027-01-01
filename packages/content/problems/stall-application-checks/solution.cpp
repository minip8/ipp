#include <bits/stdc++.h>
using namespace std;

class Solution {
    using Fields = array<string, 4>;  // name, website, tagline, about

    static string lower(string s) {
        for (char& c : s) c = tolower((unsigned char)c);
        return s;
    }

    static string trim(const string& s) {
        size_t a = s.find_first_not_of(' ');
        if (a == string::npos) return "";
        return s.substr(a, s.find_last_not_of(' ') - a + 1);
    }

    static vector<string> words(const string& text) {
        vector<string> out;
        string word;
        for (char c : lower(text) + " ") {
            if (isalnum((unsigned char)c)) {
                word += c;
            } else if (!word.empty()) {
                out.push_back(word);
                word.clear();
            }
        }
        return out;
    }

    static bool nameUsed(const Fields& f) {
        set<string> seen;
        for (int i = 1; i < 4; i++)
            for (auto& w : words(f[i])) seen.insert(w);
        int total = 0, found = 0;
        for (auto& w : words(f[0])) {
            if (w == "llc" || w == "inc" || w == "ltd") continue;
            total++;
            found += seen.count(w);
        }
        return 2 * found >= total;
    }

public:
    vector<string> review(vector<string>& rows, vector<string>& banned) {
        vector<string> phrases;
        for (auto& p : banned) phrases.push_back(lower(p));

        vector<pair<string, function<bool(const Fields&)>>> rules = {
            {"blank", [](const Fields& f) { return none_of(f.begin(), f.end(), [](auto& s) { return s.empty(); }); }},
            {"length", [](const Fields& f) { return f[2].size() >= 8 && f[2].size() <= 40; }},
            {"banned", [&](const Fields& f) {
                 string tagline = lower(f[2]), about = lower(f[3]);
                 return none_of(phrases.begin(), phrases.end(), [&](auto& p) {
                     return tagline.find(p) != string::npos || about.find(p) != string::npos;
                 });
             }},
            {"name", nameUsed},
        };

        vector<string> result;
        for (auto& row : rows) {
            Fields f;
            size_t at = 0;
            for (auto& field : f) {
                size_t comma = min(row.find(',', at), row.size());
                field = trim(row.substr(at, comma - at));
                at = comma + 1;
            }
            string verdict = "ok";
            for (auto& [word, rule] : rules) {
                if (!rule(f)) {
                    verdict = word;
                    break;
                }
            }
            result.push_back(verdict);
        }
        return result;
    }
};
