// interview++ test harness for "speak-in-turn". Appended after the candidate's code in judged runs.
// Runs the candidate's code on n real threads and returns what was said.
#include <mutex>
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

class TurnsCheck {
    static std::vector<std::vector<int>> counted(int n, int last, int late) {
        ::Turns turns(n, last);
        std::mutex m;
        std::vector<std::vector<int>> said;
        const auto body = [&](int id) {
            turns.run(id, [&, id](int k) {
                if (k % 3 == 0) std::this_thread::yield();  // another thread may not speak meanwhile
                if (k < 8) ipp_threads::nap(1);
                std::lock_guard<std::mutex> lock(m);
                said.push_back({k, id});
            });
        };
        std::vector<std::thread> threads;
        for (int id = n - 1; id >= 0; --id)
            if (id != late) threads.emplace_back(body, id);
        if (late >= 0) {
            ipp_threads::nap(40);
            threads.emplace_back(body, late);
        }
        for (auto& t : threads) t.join();
        return said;
    }

public:
    std::vector<std::vector<int>> count(int n, int last) { return counted(n, last, -1); }

    std::vector<std::vector<int>> countWithLateThread(int n, int last, int late) {
        return counted(n, last, late);
    }

    int returned(int n, int last) {
        ::Turns turns(n, last);
        std::atomic<int> back{0};
        std::vector<std::thread> threads;
        for (int id = 0; id < n; ++id)
            threads.emplace_back([&, id] {
                turns.run(id, [](int) {});
                ++back;
            });
        for (auto& t : threads) t.join();
        return back;
    }

    bool spinsWhileWaiting(int n) {
        ::Turns turns(n, 2 * n);
        std::vector<std::thread> threads;
        for (int id = 1; id < n; ++id)
            threads.emplace_back([&, id] { turns.run(id, [](int) {}); });
        const bool spins = ipp_threads::spinning();
        turns.run(0, [](int) {});
        for (auto& t : threads) t.join();
        return spins;
    }
};
