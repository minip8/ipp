#include <bits/stdc++.h>
using namespace std;

// Given: the tests use these types, so leave them as they are.
struct Delivery {
    int time;
    int id;
    vector<pair<string, int>> items;
};

struct Reply {
    int status;
    int retryAfter;
    vector<Delivery> deliveries;
    bool last;
};

class Source {
public:
    virtual ~Source() = default;
    virtual long long now() = 0;
    virtual void sleep(long long ms) = 0;
    virtual Reply get(int page) = 0;
};

class Solution {
public:
    vector<string> fetchRows(int perSecond, Source& source) {
        return {};
    }
};
