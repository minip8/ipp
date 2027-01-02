#include <bits/stdc++.h>
using namespace std;

class WorkerPool {
public:
    explicit WorkerPool(int workers) {
    }

    // Adds a job to the end of the line; false after shutdown.
    bool submit(function<void()> job) {
        return false;
    }

    // Runs every job submitted so far, ends all workers, then returns.
    void shutdown() {
    }
};
