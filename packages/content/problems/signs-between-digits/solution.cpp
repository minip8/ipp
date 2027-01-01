#include <bits/stdc++.h>
using namespace std;

class Solution {
    int n, target;
    vector<string> found;

    // `text` ends with `digit`; its value is `total`, of which `last` is the signed last number.
    void go(int digit, string& text, int total, int last) {
        if (digit == n) {
            if (total == target) found.push_back(text);
            return;
        }
        int d = digit + 1;
        size_t length = text.size();
        text += '+';
        text += char('0' + d);
        go(d, text, total + d, d);
        text[length] = '-';
        go(d, text, total - d, -d);
        text.resize(length);
        text += char('0' + d);
        int longer = last * 10 + (last > 0 ? d : -d);
        go(d, text, total - last + longer, longer);
        text.resize(length);
    }

public:
    vector<string> expressions(int n, int target) {
        this->n = n;
        this->target = target;
        found.clear();
        string text = "-1";
        go(1, text, -1, -1);
        text = "1";
        go(1, text, 1, 1);
        return found;
    }
};
