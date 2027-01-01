#include <bits/stdc++.h>
using namespace std;

class DeferredArray {
    DeferredArray* parent = nullptr;
    function<int(int)> fn;
    size_t length;
    vector<int> known;  // results for positions 0, 1, ... as far as computed

    int at(size_t i) {
        vector<DeferredArray*> missing;
        DeferredArray* node = this;
        for (; node->known.size() <= i; node = node->parent) missing.push_back(node);
        int v = node->known[i];
        for (size_t k = missing.size(); k-- > 0;) {
            v = missing[k]->fn(v);
            missing[k]->known.push_back(v);
        }
        return v;
    }

    DeferredArray(DeferredArray* parent, function<int(int)> fn)
        : parent(parent), fn(std::move(fn)), length(parent->length) {}

public:
    DeferredArray(const vector<int>& values) : length(values.size()), known(values) {}

    DeferredArray* map(function<int(int)> fn) { return new DeferredArray(this, std::move(fn)); }

    int find(int value) {
        for (size_t i = 0; i < length; i++)
            if (at(i) == value) return (int)i;
        return -1;
    }
};
