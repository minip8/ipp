#include <bits/stdc++.h>
using namespace std;

class WorkerPool {
    mutex m;
    condition_variable changed;
    deque<function<void()>> jobs;
    bool stopping = false;
    vector<thread> workers;  // last, so that the threads find the members above ready

    void work() {
        while (true) {
            function<void()> job;
            {
                unique_lock<mutex> lock(m);
                changed.wait(lock, [&] { return stopping || !jobs.empty(); });
                if (jobs.empty()) return;
                job = move(jobs.front());
                jobs.pop_front();
            }
            try {
                job();
            } catch (...) {
            }
        }
    }

public:
    explicit WorkerPool(int count) {
        for (int i = 0; i < count; ++i) workers.emplace_back([this] { work(); });
    }

    bool submit(function<void()> job) {
        lock_guard<mutex> lock(m);
        if (stopping) return false;
        jobs.push_back(move(job));
        changed.notify_one();
        return true;
    }

    void shutdown() {
        {
            lock_guard<mutex> lock(m);
            stopping = true;
        }
        changed.notify_all();
        for (thread& t : workers) t.join();
    }
};
