#include <bits/stdc++.h>
using namespace std;

using Value = shared_ptr<const int>;  // null means the end of the feed

class Reader {
public:
    // The next value, or null at the end.
    Value next() {
        return nullptr;
    }
};

// Returns n independent readers over the values of source.
vector<Reader> fanOut(function<Value()> source, int n) {
    return {};
}
