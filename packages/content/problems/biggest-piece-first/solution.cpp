#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Node {
        array<int, 27> next;
        int number = -1;  // of the piece that ends here
        Node() { next.fill(-1); }
    };

    static int slot(char ch) { return ch == ' ' ? 26 : ch - 'a'; }

public:
    vector<int> encode(vector<string>& pieces, string text) {
        vector<Node> trie(1);
        for (int p = 0; p < (int)pieces.size(); p++) {
            int node = 0;
            for (char ch : pieces[p]) {
                if (trie[node].next[slot(ch)] < 0) {
                    trie[node].next[slot(ch)] = trie.size();
                    trie.emplace_back();
                }
                node = trie[node].next[slot(ch)];
            }
            trie[node].number = p;
        }
        vector<int> out;
        size_t at = 0;
        while (at < text.size()) {
            int best = -1, node = 0;
            size_t after = at + 1;
            for (size_t i = at; i < text.size(); i++) {
                node = trie[node].next[slot(text[i])];
                if (node < 0) break;
                if (trie[node].number >= 0) {
                    best = trie[node].number;
                    after = i + 1;
                }
            }
            out.push_back(best);
            at = after;
        }
        return out;
    }
};
