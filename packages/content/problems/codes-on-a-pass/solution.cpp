#include <bits/stdc++.h>
using namespace std;

class Gate {
    vector<string> accepted;
    unordered_set<string> known;

public:
    Gate(vector<string>& accepted) : accepted(accepted), known(accepted.begin(), accepted.end()) {}

    vector<string> unpack(string packed) {
        vector<string> codes;
        for (size_t at = 0; at < packed.size();) {
            int length = (packed[at] - '0') * 10 + (packed[at + 1] - '0');
            codes.push_back(packed.substr(at + 2, length));
            at += 2 + length;
        }
        return codes;
    }

    vector<string> exact(string packed) {
        vector<string> found;
        for (string& code : unpack(packed))
            if (known.count(code)) found.push_back(code);
        return found;
    }

    vector<string> covered(string packed) {
        vector<string> codes = unpack(packed);
        unordered_map<string_view, int> position;
        for (size_t i = 0; i < codes.size(); i++) position[codes[i]] = i;
        vector<vector<string>> groups(codes.size());  // by the first code on the pass that covers them
        for (const string& code : accepted) {
            int first = INT_MAX;
            for (size_t n = 1; n <= code.size(); n++) {
                auto it = position.find(string_view(code).substr(0, n));
                if (it != position.end()) first = min(first, it->second);
            }
            if (first != INT_MAX) groups[first].push_back(code);
        }
        vector<string> found;
        for (auto& group : groups) found.insert(found.end(), group.begin(), group.end());
        return found;
    }
};
