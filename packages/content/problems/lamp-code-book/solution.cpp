#include <bits/stdc++.h>
using namespace std;

class LampCode {
    struct Node {
        char c = 0;  // 0 for a joined tree
        int left = -1, right = -1;
    };

    // Reads the tree that starts at tree[pos]. At most 62 characters, so the depth is small.
    static int read(const string& tree, size_t& pos, vector<Node>& nodes) {
        int id = nodes.size();
        nodes.push_back({});
        char c = tree[pos++];
        if (c == '*') {
            int left = read(tree, pos, nodes);
            int right = read(tree, pos, nodes);
            nodes[id].left = left;
            nodes[id].right = right;
        } else {
            nodes[id].c = c;
        }
        return id;
    }

    static void fill(const vector<Node>& nodes, int id, string& path, array<string, 128>& codes) {
        if (nodes[id].c) {
            codes[nodes[id].c] = path.empty() ? "0" : path;
            return;
        }
        path.push_back('0');
        fill(nodes, nodes[id].left, path, codes);
        path.back() = '1';
        fill(nodes, nodes[id].right, path, codes);
        path.pop_back();
    }

public:
    LampCode() {}

    vector<string> encode(string text) {
        if (text.empty()) return {"", ""};
        array<int, 128> count{};
        for (char c : text) count[c]++;
        using Item = tuple<int, char, string>;  // weight, smallest character, written tree
        priority_queue<Item, vector<Item>, greater<Item>> heap;
        for (int c = 0; c < 128; c++)
            if (count[c]) heap.emplace(count[c], (char)c, string(1, (char)c));
        while (heap.size() > 1) {
            auto [weight1, small1, left] = heap.top();
            heap.pop();
            auto [weight2, small2, right] = heap.top();
            heap.pop();
            heap.emplace(weight1 + weight2, min(small1, small2), "*" + left + right);
        }
        string tree = get<2>(heap.top()), path, bits;
        vector<Node> nodes;
        size_t pos = 0;
        read(tree, pos, nodes);
        array<string, 128> codes;
        fill(nodes, 0, path, codes);
        for (char c : text) bits += codes[c];
        return {bits, tree};
    }

    string decode(string bits, string tree) {
        if (bits.empty()) return "";
        vector<Node> nodes;
        size_t pos = 0;
        read(tree, pos, nodes);
        string out;
        int at = 0;
        for (char bit : bits) {
            if (!nodes[at].c) at = bit == '0' ? nodes[at].left : nodes[at].right;
            if (nodes[at].c) {
                out.push_back(nodes[at].c);
                at = 0;
            }
        }
        return out;
    }
};
