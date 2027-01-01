#include <bits/stdc++.h>
using namespace std;

class Solution {
    bool hangs[26][26] = {};  // [upper][lower]

    string text(int piece, int& reached) {
        reached++;
        string inside;
        for (int p = 0; p < 26; p++) {
            if (!hangs[piece][p]) continue;
            if (!inside.empty()) inside += ',';
            inside += text(p, reached);
        }
        string name(1, char('A' + piece));
        return inside.empty() ? name : name + "[" + inside + "]";
    }

public:
    string describe(string threads) {
        if (threads.size() % 4 != 3) return "bad format";
        for (size_t i = 0; i < threads.size(); i++) {
            char c = threads[i];
            bool good = i % 4 == 1 ? c == '>' : i % 4 == 3 ? c == ' ' : c >= 'A' && c <= 'Z';
            if (!good) return "bad format";
        }

        memset(hangs, 0, sizeof hangs);
        int below[26] = {}, above[26] = {};
        bool duplicate = false;
        for (size_t i = 0; i < threads.size(); i += 4) {
            int upper = threads[i] - 'A', lower = threads[i + 2] - 'A';
            duplicate |= hangs[upper][lower];
            hangs[upper][lower] = true;
            below[upper]++;
            above[lower]++;
        }
        if (duplicate) return "duplicate";
        if (*max_element(below, below + 26) > 2) return "too many";

        int pieces = 0, tops = 0, top = -1;
        for (int p = 0; p < 26; p++) {
            if (below[p] || above[p]) pieces++;
            if (below[p] && !above[p]) tops++, top = p;
        }
        if (tops > 1) return "two tops";
        if (tops == 0 || *max_element(above, above + 26) > 1) return "loop";
        int reached = 0;
        string result = text(top, reached);
        return reached == pieces ? result : "loop";
    }
};
