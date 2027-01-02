#include <bits/stdc++.h>
using namespace std;

class Shredder {
public:
    Shredder(int readers, function<void(int)> shred) {
    }

    // Called by the reader's own thread.
    void enter(int reader) {
    }

    void leave(int reader) {
    }

    // Called by the writer, who has just taken the page out of the list.
    void retire(int page) {
    }

    // Called by the writer: shreds every retired page that nobody can be standing on.
    void collect() {
    }
};
