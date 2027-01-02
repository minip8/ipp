#include <bits/stdc++.h>
using namespace std;

// Given: the tests use these two types, so leave them as they are.
struct Reply {
    int ticket;
    int status;
    map<string, string> fields;
};

class Net {
public:
    virtual ~Net() = default;
    virtual int now() = 0;
    virtual int send(const string& service, const string& key) = 0;
    virtual optional<Reply> receive(int until) = 0;
};

class Solution {
public:
    map<string, string> startScreen(const string& login, Net& net) {
        return {};
    }
};
