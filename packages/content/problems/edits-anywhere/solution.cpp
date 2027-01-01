#include <bits/stdc++.h>
using namespace std;

class LongList {
    list<vector<int>> blocks;  // none is empty; two neighbours hold more than `target` together
    size_t count = 0, target = 1, builtFor = 0;

    void build(const vector<int>& items) {
        count = builtFor = items.size();
        target = max<size_t>(16, sqrt((double)count));
        blocks.clear();
        for (size_t i = 0; i < count; i += target)
            blocks.emplace_back(items.begin() + i, items.begin() + min(count, i + target));
    }

    void rebuildIfFarOff() {
        if (count <= 4 * builtFor + 256 && 4 * count + 256 >= builtFor) return;
        vector<int> items;
        items.reserve(count);
        for (auto& b : blocks) items.insert(items.end(), b.begin(), b.end());
        build(items);
    }

    // Leaves the position inside the block in `index`.
    list<vector<int>>::iterator find(size_t& index) {
        auto it = blocks.begin();
        while (index >= it->size()) index -= (it++)->size();
        return it;
    }

    bool join(list<vector<int>>::iterator left, list<vector<int>>::iterator right) {
        if (left->size() + right->size() > target) return false;
        left->insert(left->end(), right->begin(), right->end());
        blocks.erase(right);
        return true;
    }

public:
    LongList(int n) {
        vector<int> items(n);
        iota(items.begin(), items.end(), 0);
        build(items);
    }

    int get(int index) {
        size_t at = index;
        auto it = find(at);
        return (*it)[at];
    }

    void insert(int index, int value) {
        if (blocks.empty()) blocks.emplace_back();
        size_t at = index;
        auto it = prev(blocks.end());
        if (at == count) at = it->size();
        else it = find(at);
        it->insert(it->begin() + at, value);
        count++;
        if (it->size() > 2 * target) {
            auto middle = it->begin() + it->size() / 2;
            blocks.emplace(next(it), middle, it->end());
            it->erase(middle, it->end());
        }
        rebuildIfFarOff();
    }

    int erase(int index) {
        size_t at = index;
        auto it = find(at);
        int value = (*it)[at];
        it->erase(it->begin() + at);
        count--;
        if (it->empty()) blocks.erase(it);
        else if (next(it) == blocks.end() || !join(it, next(it)))
            if (it != blocks.begin()) join(prev(it), it);
        rebuildIfFarOff();
        return value;
    }

    int size() { return count; }
};
