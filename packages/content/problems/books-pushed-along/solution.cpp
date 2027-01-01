#include <bits/stdc++.h>
using namespace std;

// A treap ordered by place on the shelf. Nodes are numbers; 0 means "no node".
class Shelf {
    struct Node {
        int left = 0, right = 0, parent = 0, count = 0;
        unsigned rank = 0;
        long long width = 0, total = 0;
    };
    vector<Node> t{1};
    unordered_map<string, int> node;
    mt19937 rng{1};
    int root = 0;

    void update(int x) {
        auto& n = t[x];
        n.count = t[n.left].count + 1 + t[n.right].count;
        n.total = t[n.left].total + n.width + t[n.right].total;
        if (n.left) t[n.left].parent = x;
        if (n.right) t[n.right].parent = x;
    }

    // The first `count` books of x go to a, the others to b.
    void split(int x, int count, int& a, int& b) {
        if (!x) {
            a = b = 0;
            return;
        }
        int inner;
        if (t[t[x].left].count >= count) {
            split(t[x].left, count, a, inner);
            t[x].left = inner;
            b = x;
        } else {
            split(t[x].right, count - t[t[x].left].count - 1, inner, b);
            t[x].right = inner;
            a = x;
        }
        update(x);
    }

    int merge(int a, int b) {
        if (!a || !b) return a + b;
        int top = t[a].rank > t[b].rank ? a : b;
        if (top == a) {
            int r = merge(t[a].right, b);
            t[a].right = r;
        } else {
            int l = merge(a, t[b].left);
            t[b].left = l;
        }
        update(top);
        return top;
    }

public:
    Shelf(vector<string>& names, vector<int>& widths) {
        for (size_t i = 0; i < names.size(); i++) insert(names[i], widths[i], i);
    }

    long long leftEdge(string name) {
        auto it = node.find(name);
        if (it == node.end()) return -1;
        int x = it->second;
        long long edge = t[t[x].left].total;
        for (int p = t[x].parent; p; x = p, p = t[p].parent) {
            if (t[p].right == x) edge += t[t[p].left].total + t[p].width;
        }
        return edge;
    }

    bool insert(string name, int width, int index) {
        int x = t.size();
        if (!node.emplace(name, x).second) return false;
        Node book;
        book.rank = rng();
        book.width = width;
        t.push_back(book);
        update(x);
        int a, b;
        split(root, index, a, b);
        root = merge(merge(a, x), b);
        t[root].parent = 0;
        return true;
    }
};
