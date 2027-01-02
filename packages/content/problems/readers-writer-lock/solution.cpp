#include <bits/stdc++.h>
using namespace std;

class SharedLock {
    mutex m;
    condition_variable mayRead, mayWrite;
    int readers = 0;
    int writersWaiting = 0;
    bool writing = false;

public:
    void lockRead() {
        unique_lock<mutex> lock(m);
        mayRead.wait(lock, [&] { return !writing && writersWaiting == 0; });
        ++readers;
    }

    void unlockRead() {
        lock_guard<mutex> lock(m);
        if (--readers == 0) mayWrite.notify_one();
    }

    void lockWrite() {
        unique_lock<mutex> lock(m);
        ++writersWaiting;
        mayWrite.wait(lock, [&] { return !writing && readers == 0; });
        --writersWaiting;
        writing = true;
    }

    void unlockWrite() {
        lock_guard<mutex> lock(m);
        writing = false;
        if (writersWaiting > 0) mayWrite.notify_one();
        else mayRead.notify_all();
    }
};
