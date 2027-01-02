#include <bits/stdc++.h>
#include <semaphore>
using namespace std;

class OwnedLock {
public:
    void lock() {
    }

    // False if the calling thread does not hold the lock.
    bool unlock() {
        return false;
    }
};
