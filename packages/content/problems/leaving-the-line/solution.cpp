#include <bits/stdc++.h>
using namespace std;

struct Node {
    int ticket;
    Node* next;
};

class Solution {
public:
    // Takes the person of this node out of the line. Returns the node that is no longer part of it.
    Node* leave(Node* node) {
        Node* behind = node->next;  // never null: at least the end marker is there
        *node = *behind;
        return behind;
    }
};
