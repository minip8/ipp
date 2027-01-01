#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Node {
        array<int, 26> next{};  // 0: no such child
        bool isName = false;
    };

public:
    vector<string> confusable(vector<string>& names) {
        vector<Node> trie(1);
        for (const string& name : names) {
            int at = 0;
            for (char c : name) {
                if (!trie[at].next[c - 'a']) {
                    trie[at].next[c - 'a'] = trie.size();
                    trie.emplace_back();
                }
                at = trie[at].next[c - 'a'];
            }
            trie[at].isName = true;
        }

        auto containsOther = [&](const string& name) {
            size_t n = name.size();
            for (size_t start = 0; start < n; start++) {
                int at = 0;
                for (size_t end = start; end < n; end++) {
                    at = trie[at].next[name[end] - 'a'];
                    if (!at) break;
                    bool whole = start == 0 && end == n - 1;
                    if (trie[at].isName && !whole) return true;
                }
            }
            return false;
        };

        vector<string> out;
        for (const string& name : names) {
            if (containsOther(name)) out.push_back(name);
        }
        return out;
    }
};
