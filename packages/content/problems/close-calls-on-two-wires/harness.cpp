// interview++ test harness for "close-calls-on-two-wires". Appended after the candidate's code in judged runs.
// Plays two wires to the candidate's function and returns which pairs it reported and when.
#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <deque>
#include <functional>
#include <memory>
#include <mutex>
#include <thread>
#include <time.h>
#include <utility>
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

class PairCheck {
    using Pair = std::vector<int>;

    // Two wires, the pairs reported so far, and a count of the readings that the candidate's code holds.
    struct Lab {
        std::mutex m;
        std::condition_variable sent;
        std::deque<int> ready[2];
        bool ended[2] = {false, false};
        std::vector<Pair> pairs;
        int held = 0, mostHeld = 0;
        // While `quiet` is silent at `floor`, each larger reading of the other wire can still be in a pair. So it has to
        // be kept in some form, also where the code lets go of the object and keeps its value.
        int quiet = -1, floor = 0, ahead = 0;
        std::thread runner;

        ReadingPtr next(int wire) {
            std::unique_lock<std::mutex> lock(m);
            sent.wait(lock, [&] { return !ready[wire].empty() || ended[wire]; });
            if (ready[wire].empty()) return nullptr;
            const int v = ready[wire].front();
            ready[wire].pop_front();
            mostHeld = std::max(mostHeld, ++held);
            if (quiet == 1 - wire && !ended[quiet] && v > floor) mostHeld = std::max(mostHeld, ++ahead);
            return ReadingPtr(new Reading{v}, [this](const Reading* r) {
                delete r;
                std::lock_guard<std::mutex> gone(m);
                --held;
            });
        }
        void send(int wire, int value) {
            std::lock_guard<std::mutex> lock(m);
            ready[wire].push_back(value);
            sent.notify_all();
        }
        void end(int wire) {
            std::lock_guard<std::mutex> lock(m);
            ended[wire] = true;
            sent.notify_all();
        }
        void start(int limit) {
            runner = std::thread([this, limit] {
                ::Solution().pairUp([this] { return next(0); }, [this] { return next(1); }, limit, [this](int a, int b) {
                    std::lock_guard<std::mutex> lock(m);
                    pairs.push_back({a, b});
                });
            });
        }
        std::size_t reported() {
            std::lock_guard<std::mutex> lock(m);
            return pairs.size();
        }
        int most() {
            std::lock_guard<std::mutex> lock(m);
            return mostHeld;
        }
        std::vector<Pair> takePairs() {
            std::lock_guard<std::mutex> lock(m);
            std::vector<Pair> out;
            out.swap(pairs);
            std::sort(out.begin(), out.end());
            return out;
        }
    };

    int limit_;
    int tooMany(Lab& lab) const { return std::max(0, lab.most() - (4 * limit_ + 4)); }

public:
    explicit PairCheck(int limit) : limit_(limit) {}

    std::vector<std::vector<std::vector<int>>> steps(std::vector<std::vector<int>>& feed) {
        Lab lab;
        lab.start(limit_);
        std::vector<std::vector<Pair>> out;
        std::vector<int> sent[2];
        int patience = 1000;
        for (const auto& step : feed) {
            const int wire = step[0] - 1, value = step[1];
            if (value < 0) {
                lab.end(wire);
                out.emplace_back();
                continue;
            }
            const auto partners = std::count_if(sent[1 - wire].begin(), sent[1 - wire].end(),
                                                [&](int o) { return std::abs(o - value) < limit_; });
            sent[wire].push_back(value);
            lab.send(wire, value);
            if (partners > 0 && !ipp_threads::waitFor([&] { return lab.reported() >= static_cast<std::size_t>(partners); }, patience))
                patience = 20;  // wrong already, so do not wait for long again
            out.push_back(lab.takePairs());
        }
        lab.end(0);
        lab.end(1);
        lab.runner.join();
        out.push_back(lab.takePairs());
        return out;
    }

    std::vector<int> oneSilent(int silent, int value, int count) {
        Lab lab;
        const int quiet = silent - 1, busy = 1 - quiet;
        lab.quiet = quiet;
        lab.floor = value;
        if (value >= 0) lab.send(quiet, value);
        for (int i = 0; i < count; ++i) lab.send(busy, i);
        lab.start(limit_);
        // Time to fetch too many.
        ipp_threads::waitFor([&] { return tooMany(lab) > 0; }, 100);
        lab.end(busy);
        ipp_threads::nap(5);
        lab.end(quiet);
        lab.runner.join();
        return {static_cast<int>(lab.reported()), tooMany(lab)};
    }

    bool spinsWhileSilent(int silent) {
        Lab lab;
        lab.send(silent - 1, 5);
        for (int i = 0; i < 20000; ++i) lab.send(2 - silent, i);
        lab.start(limit_);
        ipp_threads::nap(50);
        const bool spins = ipp_threads::spinning();
        lab.end(0);
        lab.end(1);
        lab.runner.join();
        return spins;
    }

    std::vector<long long> longRun(int count, std::vector<int>& gaps) {
        Lab lab;
        for (int w = 0; w < 2; ++w) {
            for (int i = 0; i < count; ++i) lab.send(w, i * gaps[static_cast<std::size_t>(w)]);
            lab.end(w);
        }
        lab.start(limit_);
        lab.runner.join();
        long long a = 0, b = 0;
        for (const Pair& p : lab.pairs) {
            a += p[0];
            b += p[1];
        }
        return {static_cast<long long>(lab.pairs.size()), a, b, tooMany(lab)};
    }
};
