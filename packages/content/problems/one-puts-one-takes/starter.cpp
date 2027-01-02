#include <bits/stdc++.h>
using namespace std;

template <class T>
class SpscRing {
public:
    explicit SpscRing(size_t capacity) {
    }

    ~SpscRing() {
    }

    SpscRing(const SpscRing&) = delete;
    SpscRing& operator=(const SpscRing&) = delete;

    // Moves the item to the back. If the ring is full: false, and the item is untouched.
    bool tryPush(T&& item) {
        return false;
    }

    // Takes the front item out, or returns nothing if the ring is empty.
    optional<T> tryPop() {
        return nullopt;
    }
};
