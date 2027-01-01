#include <bits/stdc++.h>
using namespace std;

class SoundArchive {
    vector<string> paths;
    vector<vector<string>> split;

    static vector<string> segments(const string& s) {
        vector<string> out(1);
        for (char c : s) {
            if (c == '/') out.emplace_back();
            else out.back() += c;
        }
        return out;
    }

    // Wildcards within one segment: after a mismatch, let the last star take one character more.
    static bool fits(const string& p, const string& s) {
        size_t i = 0, j = 0, star = string::npos, from = 0;
        while (j < s.size()) {
            if (i < p.size() && p[i] == '*') {
                star = i++;
                from = j;
            } else if (i < p.size() && (p[i] == '?' || p[i] == s[j])) {
                i++;
                j++;
            } else if (star != string::npos) {
                i = star + 1;
                j = ++from;
            } else {
                return false;
            }
        }
        while (i < p.size() && p[i] == '*') i++;
        return i == p.size();
    }

    static bool matches(const vector<string>& p, const vector<string>& s) {
        // ok[j]: the pattern from segment i on stands for the path from segment j on
        vector<char> ok(s.size() + 1, false);
        ok[s.size()] = true;
        for (int i = (int)p.size() - 1; i >= 0; i--) {
            vector<char> now(s.size() + 1, false);
            bool deep = p[i] == "**";
            if (deep) now[s.size()] = ok[s.size()];
            for (int j = (int)s.size() - 1; j >= 0; j--) {
                now[j] = deep ? ok[j] || now[j + 1] : ok[j + 1] && fits(p[i], s[j]);
            }
            ok = now;
        }
        return ok[0];
    }

public:
    SoundArchive(vector<string>& paths) : paths(paths) {
        for (auto& path : paths) split.push_back(segments(path));
    }

    vector<string> find(string pattern) {
        vector<string> p = segments(pattern), found;
        for (size_t i = 0; i < paths.size(); i++) {
            if (matches(p, split[i])) found.push_back(paths[i]);
        }
        return found;
    }
};
