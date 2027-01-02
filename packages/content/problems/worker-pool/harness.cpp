// interview++ test harness for "worker-pool". Appended after the candidate's code in judged runs.
// Gives real jobs to the candidate's pool and returns what they observed.
#include <algorithm>
#include <mutex>
#include <set>
#include <stdexcept>
#include <atomic>
#include <chrono>
#include <functional>
#include <thread>
#include <time.h>
#include <vector>

namespace ipp_threads {
inline void nap(int ms) { std::this_thread::sleep_for(std::chrono::milliseconds(ms)); }
// Waits for what a correct solution will do, so that a slow machine cannot fail it.
template <class F>
bool waitFor(F done, int ms = 1000) {
    const auto end = std::chrono::steady_clock::now() + std::chrono::milliseconds(ms);
    while (!done()) {
        if (std::chrono::steady_clock::now() > end) return false;
        nap(1);
    }
    return true;
}
inline double cpuMs() {
    timespec t{};
    clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &t);
    return static_cast<double>(t.tv_sec) * 1e3 + static_cast<double>(t.tv_nsec) / 1e6;
}
// Whether the process uses the processor while all its threads should be asleep.
inline bool spinning() {
    nap(20);
    const double before = cpuMs();
    nap(100);
    return cpuMs() - before > 30;
}
}  // namespace ipp_threads

class PoolCheck {
    int workers_;

public:
    explicit PoolCheck(int workers) : workers_(workers) {}

    std::vector<int> startOrder(int n) {
        std::mutex m;
        std::vector<int> order;
        ::WorkerPool pool(workers_);
        for (int i = 0; i < n; ++i)
            pool.submit([&, i] {
                std::lock_guard<std::mutex> lock(m);
                order.push_back(i);
            });
        pool.shutdown();
        return order;
    }

    int runAll(int n) {
        std::atomic<int> ran{0};
        ::WorkerPool pool(workers_);
        for (int i = 0; i < n; ++i)
            pool.submit([&] {
                std::this_thread::yield();
                ++ran;
            });
        pool.shutdown();
        return ran;
    }

    std::vector<int> together(int n) {
        std::mutex m;
        std::set<std::thread::id> ids;
        std::atomic<int> most{0};
        ::WorkerPool pool(workers_);
        for (int round = 0; round < 2; ++round) {
            std::atomic<int> started{0}, inside{0}, ended{0};
            const int expected = std::min(n, workers_);
            for (int i = 0; i < n; ++i)
                pool.submit([&] {
                    {
                        std::lock_guard<std::mutex> lock(m);
                        ids.insert(std::this_thread::get_id());
                    }
                    const int now = ++inside;
                    int seen = most;
                    while (seen < now && !most.compare_exchange_weak(seen, now)) {
                    }
                    ++started;
                    ipp_threads::waitFor([&] { return started >= expected; }, 800);
                    ipp_threads::nap(5);
                    --inside;
                    ++ended;
                });
            ipp_threads::waitFor([&] { return ended >= n; }, 60000);
        }
        pool.shutdown();
        return {most, static_cast<int>(ids.size())};
    }

    std::vector<int> submitWhileBusy(int n) {
        std::atomic<bool> open{false};
        std::atomic<int> busy{0}, ran{0}, submitted{0};
        ::WorkerPool pool(workers_);
        std::thread submitter([&] {
            for (int i = 0; i < workers_; ++i)
                pool.submit([&] {
                    ++busy;
                    while (!open) ipp_threads::nap(1);
                    ++ran;
                });
            ipp_threads::waitFor([&] { return busy >= workers_; });
            for (int i = 0; i < n; ++i) {
                pool.submit([&] { ++ran; });
                ++submitted;
            }
        });
        ipp_threads::waitFor([&] { return submitted >= n; }, 1000);
        const int while_busy = submitted;
        open = true;
        submitter.join();
        pool.shutdown();
        return {while_busy, ran};
    }

    int withFailures(int n) {
        std::atomic<int> ran{0};
        ::WorkerPool pool(workers_);
        for (int i = 0; i < n; ++i)
            pool.submit([&, i] {
                if (i % 3 == 0) throw std::runtime_error("this job fails on purpose");
                ++ran;
            });
        pool.shutdown();
        return ran;
    }

    int chain(int length) {
        std::atomic<int> ran{0};
        ::WorkerPool pool(workers_);
        std::function<void()> link = [&] {
            if (++ran < length) pool.submit(link);
        };
        pool.submit(link);
        ipp_threads::waitFor([&] { return ran >= length; }, 1000);
        const int before = ran;
        pool.shutdown();
        return before;
    }

    std::vector<int> afterShutdown() {
        std::atomic<int> ran{0};
        ::WorkerPool pool(workers_);
        pool.shutdown();
        const bool taken = pool.submit([&] { ++ran; });
        ipp_threads::nap(20);
        return {taken ? 1 : 0, ran};
    }

    bool spinsWhileIdle() {
        ::WorkerPool pool(workers_);
        std::atomic<int> ran{0};
        pool.submit([&] { ++ran; });
        ipp_threads::waitFor([&] { return ran == 1; });
        const bool spins = ipp_threads::spinning();
        pool.shutdown();
        return spins;
    }
};
