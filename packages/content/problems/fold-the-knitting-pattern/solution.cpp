#include <bits/stdc++.h>
using namespace std;

class PatternView {
    vector<string> lines;
    vector<int> end;  // closing line of a header, -1 for other lines
    vector<bool> folded;

    int next(int i) const { return (folded[i] ? end[i] : i) + 1; }

    // Index of the n-th visible line, or -1.
    int line(int n) const {
        int i = 0;
        while (i < (int)lines.size() && --n > 0) i = next(i);
        return i < (int)lines.size() ? i : -1;
    }

    bool set(int n, bool to) {
        int i = line(n);
        if (i < 0 || end[i] < 0 || folded[i] == to) return false;
        folded[i] = to;
        return true;
    }

public:
    PatternView(vector<string>& lines) : lines(lines), end(lines.size(), -1), folded(lines.size()) {
        vector<int> open;
        for (int i = 0; i < (int)lines.size(); i++) {
            if (lines[i].empty()) continue;
            if (lines[i].back() == '{') {
                open.push_back(i);
            } else if (lines[i].back() == '}') {
                end[open.back()] = i;
                open.pop_back();
            }
        }
    }

    vector<vector<int>> blocks() {
        vector<vector<int>> found;
        for (int i = 0; i < (int)end.size(); i++)
            if (end[i] >= 0) found.push_back({i + 1, end[i] + 1});
        return found;
    }

    bool fold(int n) { return set(n, true); }

    bool unfold(int n) { return set(n, false); }

    vector<string> render() {
        vector<string> shown;
        for (int i = 0; i < (int)lines.size(); i = next(i)) {
            char mark = end[i] < 0 ? '|' : folded[i] ? '+' : '-';
            shown.push_back(to_string(shown.size() + 1) + " " + mark + " " + lines[i]);
        }
        return shown;
    }
};
