#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<int> left, right;
    int at = -1;  // the first record that is not in the tree yet

    // Makes a tree of the next `size` records and returns its root.
    int grow(const vector<int>& next, int size) {
        if (size == 0) return -1;
        int before = grow(next, size / 2);
        int root = at;
        at = next[root];
        left[root] = before;
        right[root] = grow(next, size - 1 - size / 2);
        return root;
    }

public:
    vector<vector<int>> build(vector<int>& next, int head) {
        int n = next.size();
        left.assign(n, -1);
        right.assign(n, -1);
        at = head;
        grow(next, n);
        return {left, right};
    }
};
