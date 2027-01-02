#include <bits/stdc++.h>
using namespace std;

// Given: the tests use this class, so leave it as it is.
class Request {
public:
    virtual ~Request() = default;
    virtual bool isDone() = 0;
    virtual int join() = 0;
};

class Solution {
public:
    long long totalPages(const vector<int>& boxes, int clerks,
                         function<shared_ptr<Request>(int archive, int box)> start,
                         function<void(int minutes)> wait) {
        return 0;
    }
};
