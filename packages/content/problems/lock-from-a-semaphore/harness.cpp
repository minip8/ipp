// interview++ test harness for "lock-from-a-semaphore". Appended after the candidate's code in judged runs.
// Starts real threads on the candidate's lock and returns what they observed.
#include <algorithm>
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

class OwnedLockCheck {
    static int added(int threads, int rounds, int depth) {
        ::OwnedLock lock;
        std::atomic<int> number{0};  // atomic only so that a missing lock is a wrong count and not undefined
        std::vector<std::thread> all;
        for (int t = 0; t < threads; ++t)
            all.emplace_back([&] {
                for (int i = 0; i < rounds; ++i) {
                    for (int d = 0; d < depth; ++d) lock.lock();
                    const int old = number;
                    if (i % 3 == 0) std::this_thread::yield();
                    for (int d = 1; d < depth; ++d) lock.unlock();
                    number = old + 1;
                    lock.unlock();
                }
            });
        for (auto& t : all) t.join();
        return number;
    }

public:
    int addTogether(int threads, int rounds) { return added(threads, rounds, 1); }
    int handOver(int threads, int rounds) { return added(threads, rounds, 2); }

    std::vector<int> lockAgain(int times) {
        ::OwnedLock lock;
        std::atomic<int> in{0};
        for (int i = 0; i < times; ++i) lock.lock();
        std::thread other([&] {
            lock.lock();
            in = 1;
            lock.unlock();
        });
        for (int i = 1; i < times; ++i) lock.unlock();
        ipp_threads::nap(50);
        const int before = in;
        lock.unlock();
        ipp_threads::waitFor([&] { return in == 1; });
        const int after = in;
        other.join();
        return {before, after};
    }

    std::vector<int> unlockByStranger() {
        ::OwnedLock lock;
        std::atomic<int> answer{-1}, in{0};
        lock.lock();
        std::thread stranger([&] { answer = lock.unlock() ? 1 : 0; });
        stranger.join();
        std::vector<std::thread> others;
        for (int i = 0; i < 3; ++i)
            others.emplace_back([&] {
                lock.lock();
                ++in;
                lock.unlock();
            });
        ipp_threads::nap(50);
        const int before = in;
        lock.unlock();
        ipp_threads::waitFor([&] { return in == 3; });
        const int after = in;
        for (auto& t : others) t.join();
        return {answer, before, after};
    }

    std::vector<int> unlockWithoutLock(int times, int threads) {
        ::OwnedLock lock;
        int accepted = 0;
        for (int i = 0; i < times; ++i) accepted += lock.unlock() ? 1 : 0;
        std::atomic<int> inside{0}, most{0};
        std::vector<std::thread> all;
        for (int t = 0; t < threads; ++t)
            all.emplace_back([&] {
                lock.lock();
                const int now = ++inside;
                int seen = most;
                while (seen < now && !most.compare_exchange_weak(seen, now)) {
                }
                ipp_threads::nap(10);
                --inside;
                lock.unlock();
            });
        for (auto& t : all) t.join();
        return {accepted, most};
    }

    bool spinsWhileWaiting() {
        ::OwnedLock lock;
        lock.lock();
        std::thread other([&] {
            lock.lock();
            lock.unlock();
        });
        const bool spins = ipp_threads::spinning();
        lock.unlock();
        other.join();
        return spins;
    }
};
