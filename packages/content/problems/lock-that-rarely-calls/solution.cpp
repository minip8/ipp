#include <bits/stdc++.h>
using namespace std;

struct Futex {
    virtual ~Futex() = default;
    virtual void wait(atomic<int>& word, int expected) = 0;
    virtual void wakeOne(atomic<int>& word) = 0;
};

class QuietLock {
    enum { Free, Held, HeldAndWanted };  // wanted: somebody may be asleep
    Futex& futex;
    atomic<int> state{Free};

public:
    explicit QuietLock(Futex& futex) : futex(futex) {}

    void lock() {
        if (tryLock()) return;
        // Whoever has been here cannot know whether others still sleep, so it takes the lock as wanted.
        while (state.exchange(HeldAndWanted, memory_order_acquire) != Free) futex.wait(state, HeldAndWanted);
    }

    bool tryLock() {
        int expected = Free;
        return state.compare_exchange_strong(expected, Held, memory_order_acquire, memory_order_relaxed);
    }

    void unlock() {
        if (state.exchange(Free, memory_order_release) == HeldAndWanted) futex.wakeOne(state);
    }
};
