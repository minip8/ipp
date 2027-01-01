#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<string>> unpack(string text) {
        vector<vector<string>> bags;
        vector<int> open;
        for (size_t i = 0; i < text.size(); i++) {
            char c = text[i];
            if (c == ' ') continue;
            if (c == '(') {
                if (!open.empty()) bags[open.back()].push_back("#" + to_string(bags.size()));
                else if (!bags.empty()) return {};  // a second outermost bag
                open.push_back(bags.size());
                bags.emplace_back();
            } else if (open.empty()) {
                return {};
            } else if (c == ')') {
                open.pop_back();
            } else if (c != ',') {
                size_t end = i;
                while (end < text.size() && isalnum((unsigned char)text[end])) end++;
                bags[open.back()].push_back(text.substr(i, end - i));
                i = end - 1;
            }
        }
        if (!open.empty()) return {};
        return bags;
    }
};
