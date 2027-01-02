#include <bits/stdc++.h>
using namespace std;

// The tests pass their own Futex. Leave this as it is.
struct Futex {
    virtual ~Futex() = default;
    // Sleeps until woken, but only if word == expected. May return for no reason.
    virtual void wait(atomic<int>& word, int expected) = 0;
    // Wakes one thread that sleeps on the word, if there is one.
    virtual void wakeOne(atomic<int>& word) = 0;
};

class QuietLock {
public:
    explicit QuietLock(Futex& futex) {
    }

    void lock() {
    }

    // Takes the lock if it is free. Never waits and never calls the futex.
    bool tryLock() {
        return false;
    }

    void unlock() {
    }
};
