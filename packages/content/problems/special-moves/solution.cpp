#include <bits/stdc++.h>
using namespace std;

class MoveDetector {
    static constexpr size_t LONGEST = 200;
    struct Node {
        map<char, unique_ptr<Node>> next;
        string name;  // empty: no move ends here
    };
    Node root;  // sequences backwards
    deque<char> recent;  // newest key first

    vector<string> handle(char key) {
        recent.push_front(key);
        if (recent.size() > LONGEST) recent.pop_back();
        vector<string> done;
        Node* node = &root;
        for (char k : recent) {
            auto it = node->next.find(k);
            if (it == node->next.end()) break;
            node = it->second.get();
            if (!node->name.empty()) done.push_back(node->name);
        }
        return done;
    }

public:
    MoveDetector() {}

    void addMove(string sequence, string name) {
        Node* node = &root;
        for (size_t i = sequence.size(); i-- > 0;) {
            auto& child = node->next[sequence[i]];
            if (!child) child = make_unique<Node>();
            node = child.get();
        }
        node->name = name;
    }

    vector<string> press(string key) { return handle(key[0]); }

    int replay(string keys) {
        int total = 0;
        for (char key : keys) total += handle(key).size();
        return total;
    }
};
