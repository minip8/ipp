#include <bits/stdc++.h>
using namespace std;

class Solution {
    static string lowered(string s) {
        for (char& c : s) c = (char)tolower((unsigned char)c);
        return s;
    }

public:
    vector<string> search(vector<string>& lines, string text, bool anyCase, bool wholeLine, bool leaveOut) {
        if (anyCase) text = lowered(text);
        auto matches = [&](const string& line) {
            return wholeLine ? line == text : line.find(text) != string::npos;
        };
        vector<string> chosen;
        for (const string& line : lines)
            if (matches(anyCase ? lowered(line) : line) != leaveOut) chosen.push_back(line);
        return chosen;
    }
};
