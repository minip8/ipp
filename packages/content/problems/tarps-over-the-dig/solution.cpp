#include <bits/stdc++.h>
using namespace std;

class TarpPlan {
    struct Rect { int x1, y1, x2, y2; };
    using Change = pair<string, optional<Rect>>;  // an id and its tarp before the step

    vector<vector<int>> count;  // [y][x] -> tarps over the square
    unordered_map<string, Rect> tarps;
    vector<vector<Change>> steps;

    void cover(const Rect& r, int by) {
        for (int y = r.y1; y < r.y2; y++)
            for (int x = r.x1; x < r.x2; x++) count[y][x] += by;
    }

    optional<Rect> put(const string& id, const optional<Rect>& rect) {  // returns what was there
        optional<Rect> before;
        if (auto it = tarps.find(id); it != tarps.end()) {
            before = it->second;
            cover(*before, -1);
            tarps.erase(it);
        }
        if (rect) {
            cover(*rect, 1);
            tarps.emplace(id, *rect);
        }
        return before;
    }

public:
    TarpPlan(int width, int height) : count(height, vector<int>(width)) {}

    bool place(string id, int x1, int y1, int x2, int y2) {
        optional<Rect> before = put(id, Rect{x1, y1, x2, y2});
        steps.push_back({{id, before}});
        return before.has_value();
    }

    int remove(vector<string>& ids) {
        vector<Change> step;
        for (const string& id : ids)
            if (auto before = put(id, nullopt)) step.emplace_back(id, before);
        const int removed = step.size();
        if (removed) steps.push_back(move(step));
        return removed;
    }

    int covers(int x, int y) { return count[y][x]; }

    bool undo() {
        if (steps.empty()) return false;
        for (auto& [id, before] : steps.back()) put(id, before);
        steps.pop_back();
        return true;
    }
};
