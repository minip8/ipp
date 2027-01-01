#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string bestWord(string strip) { return best(strip, 0, strip.size()); }

private:
    // Best word of strip[from, to). Every gap lacks the latest letter, so at most 26 calls are nested.
    static string best(const string& strip, size_t from, size_t to) {
        if (from == to) return "";
        char latest = *max_element(strip.begin() + from, strip.begin() + to);
        size_t copies = 0, gapStart = from;
        string rest;
        for (size_t i = from; i <= to; i++) {
            if (i < to && strip[i] != latest) continue;
            rest = max(rest, best(strip, gapStart, i));
            gapStart = i + 1;
            copies += i < to;
        }
        return string(copies, latest) + rest;
    }
};
