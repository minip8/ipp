// interview++ test harness for "blocking-queue". Appended after the candidate's code in judged runs.
// Starts real threads on the candidate's queue and returns what they observed.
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

// Gives the processor away while it is copied, so that a queue without a lock is caught in the act.
struct IppItem {
    int value = -1;
    IppItem() = default;
    explicit IppItem(int v) : value(v) {}
    IppItem(const IppItem& o) : value(o.value) { pause(); }
    IppItem& operator=(const IppItem& o) {
        const int v = o.value;
        pause();
        value = v;
        return *this;
    }
    void pause() const {
        if (value % 3 == 0) std::this_thread::yield();
    }
};

class QueueCheck {
    int capacity_;
    ::BlockingQueue<IppItem> queue_;

public:
    explicit QueueCheck(int capacity) : capacity_(capacity), queue_(capacity) {}

    std::vector<int> roundTrip(std::vector<int>& items) {
        std::vector<int> out;
        for (int v : items) queue_.put(IppItem(v));
        for (std::size_t i = 0; i < items.size(); ++i) out.push_back(queue_.take().value);
        return out;
    }

    std::vector<int> putsWithoutTake(int n) {
        std::atomic<int> done{0};
        std::thread putter([&] {
            for (int i = 0; i < n; ++i) {
                queue_.put(IppItem(i));
                ++done;
            }
        });
        ipp_threads::waitFor([&] { return done >= std::min(n, capacity_); });
        ipp_threads::nap(30);
        std::vector<int> out{done, static_cast<int>(queue_.size())};
        for (int i = 0; i < n; ++i) queue_.take();
        putter.join();
        return out;
    }

    std::vector<int> takesWithoutPut(int n) {
        std::atomic<int> done{0};
        std::vector<std::thread> takers;
        for (int i = 0; i < n; ++i)
            takers.emplace_back([&] {
                queue_.take();
                ++done;
            });
        ipp_threads::nap(50);
        const int before = done;
        for (int i = 0; i < n; ++i) queue_.put(IppItem(i));
        ipp_threads::waitFor([&] { return done >= n; });
        const int after = done;
        for (int i = after; i < n; ++i) queue_.put(IppItem(i));  // frees takers that were not woken
        for (auto& t : takers) t.join();
        return {before, after};
    }

    std::vector<int> transfer(int producers, int consumers, int itemsEach) {
        const int total = producers * itemsEach;
        std::vector<std::vector<int>> got(static_cast<std::size_t>(consumers));
        std::vector<std::thread> threads;
        for (int p = 0; p < producers; ++p)
            threads.emplace_back([&, p] {
                for (int i = 0; i < itemsEach; ++i) queue_.put(IppItem(p * itemsEach + i));
            });
        for (int c = 0; c < consumers; ++c)
            threads.emplace_back([&, c] {
                const int mine = total / consumers + (c < total % consumers ? 1 : 0);
                for (int i = 0; i < mine; ++i)
                    got[static_cast<std::size_t>(c)].push_back(queue_.take().value);
            });
        for (auto& t : threads) t.join();
        std::vector<char> seen(static_cast<std::size_t>(total), 0);
        int distinct = 0, again = 0, late = 0;
        for (const auto& mine : got) {
            std::vector<int> last(static_cast<std::size_t>(producers), -1);
            for (int v : mine) {
                if (v < 0 || v >= total) continue;
                char& s = seen[static_cast<std::size_t>(v)];
                s ? ++again : ++distinct;
                s = 1;
                int& l = last[static_cast<std::size_t>(v / itemsEach)];
                if (v < l) ++late;
                l = std::max(l, v);
            }
        }
        return {distinct, again, late};
    }

    bool spinsWhileFull() {
        std::thread putter([&] {
            for (int i = 0; i <= capacity_; ++i) queue_.put(IppItem(i));
        });
        ipp_threads::waitFor([&] { return queue_.size() >= capacity_; });
        const bool spins = ipp_threads::spinning();
        for (int i = 0; i <= capacity_; ++i) queue_.take();
        putter.join();
        return spins;
    }

    bool spinsWhileEmpty() {
        std::thread taker([&] { queue_.take(); });
        const bool spins = ipp_threads::spinning();
        queue_.put(IppItem(1));
        taker.join();
        return spins;
    }
};
