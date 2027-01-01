#include <bits/stdc++.h>
using namespace std;

class SkipList {
    static constexpr int LANES = 16;

    struct Node {
        int value, copies;
        vector<Node*> next;  // one link per lane
        Node(int value, int height) : value(value), copies(1), next(height, nullptr) {}
    };

    Node head{-1, LANES};
    mt19937 random{random_device{}()};

    // The last node with a smaller value, in every lane.
    array<Node*, LANES> walk(int value) {
        array<Node*, LANES> before;
        Node* node = &head;
        for (int lane = LANES - 1; lane >= 0; lane--) {
            while (node->next[lane] && node->next[lane]->value < value) node = node->next[lane];
            before[lane] = node;
        }
        return before;
    }

public:
    SkipList() = default;
    SkipList(const SkipList&) = delete;
    SkipList& operator=(const SkipList&) = delete;
    ~SkipList() {
        for (Node* node = head.next[0]; node;) delete exchange(node, node->next[0]);
    }

    void add(int value) {
        auto before = walk(value);
        Node* found = before[0]->next[0];
        if (found && found->value == value) {
            found->copies++;
            return;
        }
        int height = 1;
        while (height < LANES && random() % 2) height++;
        Node* node = new Node(value, height);
        for (int lane = 0; lane < height; lane++) node->next[lane] = exchange(before[lane]->next[lane], node);
    }

    bool erase(int value) {
        auto before = walk(value);
        Node* node = before[0]->next[0];
        if (!node || node->value != value) return false;
        if (--node->copies == 0) {
            for (size_t lane = 0; lane < node->next.size(); lane++) before[lane]->next[lane] = node->next[lane];
            delete node;
        }
        return true;
    }

    bool search(int value) { return atLeast(value) == value; }

    int atLeast(int value) {
        Node* node = walk(value)[0]->next[0];
        return node ? node->value : -1;
    }
};
