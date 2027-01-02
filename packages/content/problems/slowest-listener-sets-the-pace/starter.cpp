#include <bits/stdc++.h>
using namespace std;

template <class T>
class BroadcastRing {
public:
    BroadcastRing(int capacity, int readers) {
    }

    // False if some listener still has `capacity` items to read.
    bool tryPublish(const T& item) {
        return false;
    }

    // The next item for this listener, or nothing.
    optional<T> tryRead(int reader) {
        return nullopt;
    }

    // How many items this listener has not read yet.
    int waiting(int reader) {
        return 0;
    }

    // The listener stops for good.
    void leave(int reader) {
    }
};
