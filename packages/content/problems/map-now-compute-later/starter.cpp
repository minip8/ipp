#include <bits/stdc++.h>
using namespace std;

class DeferredArray {
public:
    DeferredArray(const vector<int>& values) {
    }

    // Returns a new array (made with new) without calling fn.
    DeferredArray* map(function<int(int)> fn) {
        return nullptr;
    }

    // Returns the first position that holds value, or -1.
    int find(int value) {
        return -1;
    }
};
