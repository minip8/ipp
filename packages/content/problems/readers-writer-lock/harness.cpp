// interview++ test harness for "readers-writer-lock". Appended after the candidate's code in judged runs.
// Starts real threads on the candidate's lock and returns what they observed.
#include <algorithm>
#include <mutex>
#include <string>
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

class SharedLockCheck {
    // One try of writerComesBetween. The writer cannot be seen waiting from outside, so it gets `ms` for it.
    static std::vector<std::string> between(int ms) {
        ::SharedLock lock;
        std::mutex m;
        std::vector<std::string> log;
        const auto note = [&](const char* what) {
            std::lock_guard<std::mutex> hold(m);
            log.push_back(what);
        };
        std::atomic<bool> writerComes{false}, readerComes{false};
        lock.lockRead();
        note("reader A in");
        std::thread writer([&] {
            writerComes = true;
            lock.lockWrite();
            note("writer in");
            ipp_threads::nap(20);
            note("writer out");
            lock.unlockWrite();
        });
        ipp_threads::waitFor([&] { return writerComes.load(); });
        ipp_threads::nap(ms);
        std::thread reader([&] {
            readerComes = true;
            lock.lockRead();
            note("reader B in");
            note("reader B out");
            lock.unlockRead();
        });
        ipp_threads::waitFor([&] { return readerComes.load(); });
        ipp_threads::nap(ms);
        note("reader A out");
        lock.unlockRead();
        writer.join();
        reader.join();
        return log;
    }

public:
    int readersTogether(int n) {
        ::SharedLock lock;
        std::atomic<int> inside{0}, most{0};
        std::vector<std::thread> threads;
        for (int i = 0; i < n; ++i)
            threads.emplace_back([&] {
                lock.lockRead();
                const int now = ++inside;
                int seen = most;
                while (seen < now && !most.compare_exchange_weak(seen, now)) {
                }
                ipp_threads::waitFor([&] { return most >= n; });
                --inside;
                lock.unlockRead();
            });
        for (auto& t : threads) t.join();
        return most;
    }

    int writersCount(int writers, int rounds) {
        ::SharedLock lock;
        std::atomic<int> number{0};  // atomic only so that a missing lock is a wrong count and not undefined
        std::vector<std::thread> threads;
        for (int w = 0; w < writers; ++w)
            threads.emplace_back([&] {
                for (int i = 0; i < rounds; ++i) {
                    lock.lockWrite();
                    const int old = number;
                    if (i % 3 == 0) std::this_thread::yield();
                    number = old + 1;
                    lock.unlockWrite();
                }
            });
        for (auto& t : threads) t.join();
        return number;
    }

    std::vector<int> mixed(int readers, int writers, int rounds) {
        ::SharedLock lock;
        std::atomic<int> left{0}, right{0}, different{0};
        std::vector<std::thread> threads;
        for (int w = 0; w < writers; ++w)
            threads.emplace_back([&] {
                for (int i = 0; i < rounds; ++i) {
                    lock.lockWrite();
                    const int next = left + 1;
                    left = next;
                    std::this_thread::yield();
                    right = next;
                    lock.unlockWrite();
                }
            });
        for (int r = 0; r < readers; ++r)
            threads.emplace_back([&] {
                for (int i = 0; i < rounds; ++i) {
                    lock.lockRead();
                    const int a = left;
                    if (i % 3 == 0) std::this_thread::yield();
                    if (a != right) ++different;
                    lock.unlockRead();
                }
            });
        for (auto& t : threads) t.join();
        return {left, different};
    }

    std::vector<int> readersBehindWriter(int n) {
        ::SharedLock lock;
        std::atomic<int> in{0};
        lock.lockWrite();
        std::vector<std::thread> threads;
        for (int i = 0; i < n; ++i)
            threads.emplace_back([&] {
                lock.lockRead();
                ++in;
                ipp_threads::waitFor([&] { return in >= n; });
                lock.unlockRead();
            });
        ipp_threads::nap(50);
        const int before = in;
        lock.unlockWrite();
        for (auto& t : threads) t.join();
        return {before, in};
    }

    std::vector<std::string> writerComesBetween() {
        const std::vector<std::string> fair{"reader A in", "reader A out", "writer in",
                                            "writer out",  "reader B in",  "reader B out"};
        std::vector<std::string> log;
        for (int ms : {40, 120, 360}) {  // again with more time, in case the writer was slow to start
            log = between(ms);
            if (log == fair) break;
        }
        return log;
    }

    bool writerAmongReaders(int readers) {
        ::SharedLock lock;
        std::atomic<bool> wrote{false}, stop{false};
        std::atomic<int> inside{0};
        std::vector<std::thread> threads;
        for (int r = 0; r < readers; ++r)
            threads.emplace_back([&] {
                while (!stop) {
                    lock.lockRead();
                    ++inside;
                    // Stays until another reader is inside. Gives up when a waiting writer keeps the others out.
                    ipp_threads::waitFor([&] { return inside > 1 || stop; }, 60);
                    ipp_threads::nap(1);
                    --inside;
                    lock.unlockRead();
                }
            });
        ipp_threads::waitFor([&] { return inside > 1; });
        std::thread writer([&] {
            lock.lockWrite();
            wrote = true;
            lock.unlockWrite();
        });
        ipp_threads::waitFor([&] { return wrote.load(); });
        const bool result = wrote;
        stop = true;
        for (auto& t : threads) t.join();
        writer.join();
        return result;
    }

    bool spinsWhileWaiting() {
        ::SharedLock lock;
        lock.lockWrite();
        std::thread reader([&] {
            lock.lockRead();
            lock.unlockRead();
        });
        std::thread writer([&] {
            lock.lockWrite();
            lock.unlockWrite();
        });
        const bool spins = ipp_threads::spinning();
        lock.unlockWrite();
        reader.join();
        writer.join();
        return spins;
    }
};
