#include <bits/stdc++.h>
using namespace std;

class Canvas {
    static constexpr int ABSENT = -1;
    using Batch = map<pair<string, string>, pair<int, int>>;  // property -> value before, value after

    unordered_map<string, map<string, int>> layers;
    Batch open;
    vector<Batch> done, undone;

    void put(const pair<string, string>& key, int value) {
        if (value != ABSENT) {
            layers[key.first][key.second] = value;
            return;
        }
        auto it = layers.find(key.first);
        it->second.erase(key.second);
        if (it->second.empty()) layers.erase(it);
    }

public:
    Canvas() {}

    void apply(string layer, string property, int value) {
        undone.clear();
        auto& props = layers[layer];
        auto old = props.find(property);
        int before = old == props.end() ? ABSENT : old->second;
        open.try_emplace({layer, property}, before, value).first->second.second = value;
        props[property] = value;
    }

    bool commit() {
        if (open.empty()) return false;
        done.push_back(move(open));
        open = {};
        return true;
    }

    bool undo() {
        commit();
        if (done.empty()) return false;
        for (auto& [key, change] : done.back()) put(key, change.first);
        undone.push_back(move(done.back()));
        done.pop_back();
        return true;
    }

    bool redo() {
        if (undone.empty()) return false;
        for (auto& [key, change] : undone.back()) put(key, change.second);
        done.push_back(move(undone.back()));
        undone.pop_back();
        return true;
    }

    vector<string> describe(string layer) {
        vector<string> out;
        auto it = layers.find(layer);
        if (it == layers.end()) return out;
        for (auto& [property, value] : it->second) out.push_back(property + "=" + to_string(value));
        return out;
    }

    int layerCount() { return layers.size(); }
};
