#include <bits/stdc++.h>
using namespace std;

class Solution {
    static string typed(const string& raw) {
        if (raw == "true" || raw == "false") return "b:" + raw;
        size_t first = !raw.empty() && raw[0] == '-';
        bool digits = first < raw.size() && raw[first] != '0';
        for (size_t i = first; i < raw.size(); i++) digits = digits && raw[i] >= '0' && raw[i] <= '9';
        return (raw == "0" || digits ? "i:" : "s:") + raw;
    }

    // Reads the item at pos and leaves pos just behind it.
    static string item(const string& text, size_t& pos) {
        if (pos < text.size() && text[pos] == '"') {
            string out = "s:";
            for (pos++; text[pos] != '"'; pos++) {
                if (text[pos] == '\\') pos++;
                out += text[pos];
            }
            pos++;
            return out;
        }
        size_t start = pos;
        while (pos < text.size() && text[pos] != '&' && text[pos] != ',' && text[pos] != ']') pos++;
        return typed(text.substr(start, pos - start));
    }

public:
    vector<vector<string>> readQuery(string text) {
        vector<vector<string>> result;
        unordered_map<string, size_t> place;  // key -> index in result
        auto entry = [&](const string& key) -> vector<string>& {
            auto [it, isNew] = place.try_emplace(key, result.size());
            if (isNew) result.push_back({key});
            return result[it->second];
        };
        size_t n = text.size(), pos = 0;
        while (pos < n) {
            if (text[pos] == '!') {
                size_t end = min(text.find('&', pos), n);
                entry(text.substr(pos + 1, end - pos - 1)).push_back("b:true");
                pos = end;
            } else {
                size_t end = text.find('=', pos);
                vector<string>& found = entry(text.substr(pos, end - pos));
                pos = end + 1;
                if (pos < n && text[pos] == '[') {
                    pos++;
                    if (text[pos] != ']') {
                        found.push_back(item(text, pos));
                        while (text[pos] == ',') found.push_back(item(text, ++pos));
                    }
                    pos++;  // the closing bracket
                } else {
                    found.push_back(item(text, pos));
                }
            }
            pos++;  // the '&', or past the end
        }
        return result;
    }
};
