#include <bits/stdc++.h>
using namespace std;

// Given: the tests use this type, so leave it as it is.
struct Reply {
    int status;
    string body;
};

class Solution {
    static constexpr int TRIES = 4;

    // The whole body of the page, or "" if it has to count as a dead end.
    static string fetch(const string& address, const function<Reply(const string&)>& get) {
        for (int i = 0; i < TRIES; ++i) {
            const Reply reply = get(address);
            const string& body = reply.body;
            if (reply.status == 404) break;
            if (reply.status == 200 && (body.starts_with("next:") || body.starts_with("word:")) && body.ends_with(';'))
                return body;
        }
        return "";
    }

public:
    string findWord(const string& start, function<Reply(const string& address)> get) {
        vector<string> level{start};
        unordered_set<string> seen{start};
        while (!level.empty()) {
            vector<string> words, following;
            for (const string& address : level) {
                const string body = fetch(address, get);
                if (body.empty()) continue;
                const string inside = body.substr(5, body.size() - 6);
                if (body.starts_with("word:")) {
                    words.push_back(inside);
                    continue;
                }
                istringstream list(inside);
                for (string other; getline(list, other, ',');)
                    if (seen.insert(other).second) following.push_back(other);
            }
            if (!words.empty()) return *min_element(words.begin(), words.end());
            level = move(following);
        }
        return "";
    }
};
