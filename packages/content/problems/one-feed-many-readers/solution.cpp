#include <bits/stdc++.h>
using namespace std;

using Value = shared_ptr<const int>;  // null means the end of the feed

struct Shared {
    function<Value()> source;
    int readers;
    deque<pair<Value, int>> waiting;  // value and how many readers still need it
    long long dropped = 0;            // values already gone from the front
    bool finished = false;
};

class Reader {
    shared_ptr<Shared> shared;
    long long done = 0;  // values read so far

public:
    explicit Reader(shared_ptr<Shared> shared) : shared(std::move(shared)) {}

    Value next() {
        Shared& s = *shared;
        size_t at = done - s.dropped;
        if (at == s.waiting.size()) {
            if (s.finished) return nullptr;
            Value value = s.source();
            if (!value) {
                s.finished = true;
                return nullptr;
            }
            s.waiting.push_back({std::move(value), s.readers});
        }
        done++;
        Value value = s.waiting[at].first;
        if (--s.waiting[at].second == 0) {
            s.waiting.pop_front();
            s.dropped++;
        }
        return value;
    }
};

vector<Reader> fanOut(function<Value()> source, int n) {
    auto shared = make_shared<Shared>();
    shared->source = std::move(source);
    shared->readers = n;
    return vector<Reader>(n, Reader(shared));
}
