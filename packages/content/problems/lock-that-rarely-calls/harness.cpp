// interview++ test harness for "lock-that-rarely-calls". Appended after the candidate's code in judged runs.
// Gives the candidate's lock a futex that counts, starts real threads on it and returns what they observed.
#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <functional>
#include <list>
#include <mutex>
#include <thread>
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
}  // namespace ipp_threads

class IppFutex : public ::Futex {
    struct Sleeper {
        const void* word;
        std::condition_variable bell;
        bool woken = false;
    };
    std::mutex m_;
    std::list<Sleeper*> asleep_;
    int calls_ = 0, waits_ = 0;
    const bool moody_;

public:
    // moody: every third call of wait returns for no reason.
    explicit IppFutex(bool moody = false) : moody_(moody) {}

    void wait(std::atomic<int>& word, int expected) override {
        std::unique_lock<std::mutex> lock(m_);
        ++calls_;
        if (moody_ && ++waits_ % 3 == 0) return;
        if (word.load() != expected) return;
        Sleeper me{&word, {}, false};
        asleep_.push_back(&me);
        me.bell.wait(lock, [&] { return me.woken; });
    }

    void wakeOne(std::atomic<int>& word) override {
        std::lock_guard<std::mutex> lock(m_);
        ++calls_;
        for (auto it = asleep_.begin(); it != asleep_.end(); ++it)
            if ((*it)->word == &word) {
                ring(it);
                return;
            }
    }

    void wakeEverybody() {
        std::lock_guard<std::mutex> lock(m_);
        while (!asleep_.empty()) ring(asleep_.begin());
    }
    int asleep() {
        std::lock_guard<std::mutex> lock(m_);
        return static_cast<int>(asleep_.size());
    }
    int calls() {
        std::lock_guard<std::mutex> lock(m_);
        return calls_;
    }

private:
    void ring(std::list<Sleeper*>::iterator it) {
        Sleeper* s = *it;
        asleep_.erase(it);
        s->woken = true;
        s->bell.notify_one();
    }
};

class LockCheck {
    // n threads that want a lock which the main thread holds. Each keeps it until `go` is set.
    struct Crowd {
        IppFutex futex;
        ::QuietLock lock{futex};
        std::atomic<int> had{0};
        std::atomic<bool> go{false};
        std::vector<std::thread> threads;
        int n;

        explicit Crowd(int count) : n(count) {
            lock.lock();
            for (int i = 0; i < n; ++i)
                threads.emplace_back([this] {
                    lock.lock();
                    ++had;
                    while (!go) ipp_threads::nap(1);
                    lock.unlock();
                });
        }
        int asleep() {
            ipp_threads::waitFor([&] { return futex.asleep() >= n; }, 800);
            return futex.asleep();
        }
        // How many had the lock in the end, without help for those who were forgotten.
        int finish() {
            go = true;
            ipp_threads::waitFor([&] { return had >= n; }, 800);
            const int out = had;
            while (had < n) {
                futex.wakeEverybody();
                ipp_threads::nap(1);
            }
            for (auto& t : threads) t.join();
            return out;
        }
    };

public:
    std::vector<int> alone(int rounds) {
        IppFutex futex;
        ::QuietLock lock(futex);
        int taken = 0;
        for (int i = 0; i < rounds; ++i) {
            if (i % 2 == 0) {
                lock.lock();
            } else if (lock.tryLock()) {
                ++taken;
            } else {
                continue;
            }
            lock.unlock();
        }
        return {taken, futex.calls()};
    }

    std::vector<int> sleepers(int n) {
        Crowd c(n);
        const int asleep = c.asleep();
        c.lock.unlock();
        ipp_threads::waitFor([&] { return c.had >= 1; }, 800);
        ipp_threads::nap(20);
        const int first = c.had;
        return {asleep, first, c.finish()};
    }

    std::vector<int> wokenForNothing(int n) {
        Crowd c(n);
        c.asleep();
        c.futex.wakeEverybody();
        const int again = c.asleep();
        ipp_threads::nap(20);
        const int inside = c.had;
        c.lock.unlock();
        return {inside, again, c.finish()};
    }

    std::vector<int> refusedBetween(int n) {
        Crowd c(n);
        c.asleep();
        const bool taken = c.lock.tryLock();
        c.lock.unlock();
        return {taken ? 1 : 0, c.finish()};
    }

    int quietAgain(int n, int rounds) {
        Crowd c(n);
        c.asleep();
        c.lock.unlock();
        c.finish();
        c.lock.lock();
        c.lock.unlock();
        const int before = c.futex.calls();
        for (int i = 0; i < rounds; ++i) {
            c.lock.lock();
            c.lock.unlock();
        }
        return c.futex.calls() - before;
    }

    int addTogether(int threads, int rounds) {
        IppFutex futex(true);
        ::QuietLock lock(futex);
        std::atomic<int> number{0};  // atomic only so that a missing lock is a wrong count and not undefined
        std::vector<std::thread> all;
        for (int t = 0; t < threads; ++t)
            all.emplace_back([&] {
                for (int i = 0; i < rounds; ++i) {
                    lock.lock();
                    const int old = number;
                    if (i % 3 == 0) std::this_thread::yield();
                    number = old + 1;
                    lock.unlock();
                }
            });
        for (auto& t : all) t.join();
        return number;
    }
};
