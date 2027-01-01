#include <bits/stdc++.h>
using namespace std;

class CaveCode {
    vector<vector<int>> passages;
    string letters;
    unordered_map<char, string> codes;

public:
    CaveCode(vector<vector<int>>& passages, string letters) : passages(passages), letters(letters) {
        vector<pair<int, char>> cameFrom(passages.size());  // chamber -> chamber before it, passage number
        for (int i = 0; i < (int)passages.size(); i++)
            for (int k = 0; k < (int)passages[i].size(); k++) cameFrom[passages[i][k]] = {i, char('0' + k)};
        for (int i = 0; i < (int)letters.size(); i++) {
            if (letters[i] == '.') continue;
            string path;
            for (int at = i; at != 0; at = cameFrom[at].first) path += cameFrom[at].second;
            reverse(path.begin(), path.end());
            codes[letters[i]] = path;
        }
    }

    string encode(string message) {
        string code;
        for (char letter : message) code += codes[letter];
        return code;
    }

    string decode(string code) {
        string message;
        int chamber = 0;
        for (char digit : code) {
            auto& ways = passages[chamber];
            if (digit - '0' >= (int)ways.size()) return "?";
            chamber = ways[digit - '0'];
            if (passages[chamber].empty()) {
                message += letters[chamber];
                chamber = 0;
            }
        }
        return chamber == 0 ? message : "?";
    }
};
