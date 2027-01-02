#include <bits/stdc++.h>
#include <semaphore>
using namespace std;

class OwnedLock {
    binary_semaphore free{1};
    atomic<thread::id> owner{};
    int depth = 0;  // touched only by the holder

public:
    void lock() {
        const auto me = this_thread::get_id();
        if (owner.load(memory_order_relaxed) == me) {  // only this thread ever writes its own id
            ++depth;
            return;
        }
        free.acquire();
        owner.store(me, memory_order_relaxed);
        depth = 1;
    }

    bool unlock() {
        if (owner.load(memory_order_relaxed) != this_thread::get_id()) return false;
        if (--depth == 0) {
            owner.store(thread::id(), memory_order_relaxed);  // before the release
            free.release();
        }
        return true;
    }
};
