#include <bits/stdc++.h>
using namespace std;

class Solution {
    set<pair<int, int>> seen;

    bool search(int r, int c, const function<bool(char)>& move, const function<bool()>& atLeak) {
        static const char there[] = "UDLR", back[] = "DURL";
        static const int dr[] = {-1, 1, 0, 0}, dc[] = {0, 0, -1, 1};
        seen.insert({r, c});
        if (atLeak()) return true;
        for (int i = 0; i < 4; i++) {
            if (seen.count({r + dr[i], c + dc[i]}) || !move(there[i])) continue;
            if (search(r + dr[i], c + dc[i], move, atLeak)) return true;
            move(back[i]);
        }
        return false;
    }

public:
    bool findLeak(const function<bool(char)>& move, const function<bool()>& atLeak) {
        return search(0, 0, move, atLeak);
    }
};
