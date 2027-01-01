#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Node {
        int child[2] = {-1, -1};
        int first = INT_MAX;  // lowest index of a block that ends here
    };

    static uint32_t number(const string& address) {
        istringstream in(address);
        uint32_t x = 0;
        for (int i = 0; i < 4; i++) {
            uint32_t part;
            in >> part;
            in.ignore();
            x = x << 8 | part;
        }
        return x;
    }

public:
    vector<int> firstClaims(vector<string>& blocks, vector<string>& addresses) {
        vector<Node> trie(1);
        for (int i = 0; i < (int)blocks.size(); i++) {
            size_t slash = blocks[i].find('/');
            uint32_t x = number(blocks[i].substr(0, slash));
            int length = stoi(blocks[i].substr(slash + 1)), at = 0;
            for (int k = 0; k < length; k++) {
                int bit = x >> (31 - k) & 1;
                if (trie[at].child[bit] < 0) {
                    trie[at].child[bit] = trie.size();
                    trie.emplace_back();
                }
                at = trie[at].child[bit];
            }
            trie[at].first = min(trie[at].first, i);
        }
        vector<int> out;
        for (auto& address : addresses) {
            uint32_t x = number(address);
            int best = INT_MAX, at = 0;
            for (int k = 0; at >= 0; k++) {
                best = min(best, trie[at].first);
                at = k < 32 ? trie[at].child[x >> (31 - k) & 1] : -1;
            }
            out.push_back(best == INT_MAX ? -1 : best);
        }
        return out;
    }
};
