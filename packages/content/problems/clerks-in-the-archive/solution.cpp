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
        long long total = 0;
        vector<int> started(boxes.size(), 0);
        vector<vector<shared_ptr<Request>>> openRequests(boxes.size());
        while (true) {
            bool busy = false;
            for (size_t a = 0; a < boxes.size(); ++a) {
                auto& open = openRequests[a];
                erase_if(open, [&](const shared_ptr<Request>& request) {
                    if (!request->isDone()) return false;
                    total += max(0, request->join());  // -1 is a missing box
                    return true;
                });
                while (static_cast<int>(open.size()) < clerks && started[a] < boxes[a])
                    open.push_back(start(static_cast<int>(a), started[a]++));
                busy |= !open.empty();
            }
            if (!busy) return total;
            wait(1);
        }
    }
};
