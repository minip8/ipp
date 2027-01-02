// interview++ test harness for "back-in-service-carefully". Appended after the candidate's code in judged runs.
// Owns the clock and the tasks: a task runs on its own thread and ends when the test says so, so calls overlap exactly.
#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

class BreakerCheck {
    struct Boom {};
    struct Call {
        bool entered = false;
        char outcome = 0;  // set by the test: 'S', 'F' or 'X'
        std::string result;
    };

    std::mutex m_;
    std::condition_variable cv_;
    std::atomic<int> now_{0};
    const int trials_;
    std::function<void()> hold_;  // called by the clock, when set; guarded by m_
    bool stuck_ = false;  // a call got stuck: nobody waits for anything any more
    std::map<int, std::shared_ptr<Call>> calls_;
    std::vector<std::pair<std::shared_ptr<Call>, std::thread>> threads_;
    ::Breaker breaker_;

    int clock() {
        std::function<void()> hold;
        {
            std::lock_guard<std::mutex> g(m_);
            hold = hold_;
        }
        if (hold) hold();
        return now_;
    }

    template <class F>
    bool wait(F done, int ms = 1000) {
        std::unique_lock<std::mutex> g(m_);
        cv_.wait_for(g, std::chrono::milliseconds(ms), [&] { return stuck_ || done(); });
        return done();
    }

    std::string stuck() {
        tell([&] { stuck_ = true; });
        return "stuck";
    }

    template <class F>
    void tell(F change) {
        std::lock_guard<std::mutex> g(m_);
        change();
        cv_.notify_all();
    }

    // Joins the threads of calls that are over: each one keeps its stack until then.
    void reap() {
        std::erase_if(threads_, [&](auto& t) {
            {
                std::lock_guard<std::mutex> g(m_);
                if (t.first->result.empty()) return false;
            }
            t.second.join();
            return true;
        });
    }

    static bool finish(char outcome) {
        if (outcome == 'X') throw Boom();
        return outcome == 'S';
    }

    std::string result(const std::function<bool()>& task) {
        try {
            return breaker_.call(task);
        } catch (const Boom&) {
            return "raised";
        }
    }

public:
    BreakerCheck(int failLimit, int coolDown, int trials)
        : trials_(trials), breaker_(failLimit, coolDown, trials, [this] { return clock(); }) {}
    BreakerCheck(const BreakerCheck&) = delete;
    BreakerCheck& operator=(const BreakerCheck&) = delete;

    ~BreakerCheck() {
        tell([&] {
            hold_ = nullptr;
            for (auto& [id, c] : calls_)
                if (!c->outcome) c->outcome = 'S';
        });
        for (auto& t : threads_) t.second.join();
    }

    void setTime(int time) { now_ = time; }

    std::string state() { return breaker_.state(); }

    std::vector<std::string> run(std::string outcomes) {
        std::vector<std::string> out;
        for (char o : outcomes) out.push_back(result([o] { return finish(o); }));
        return out;
    }

    std::string begin(int id) {
        if (stuck_) return "stuck";
        reap();
        auto c = std::make_shared<Call>();
        tell([&] { calls_[id] = c; });
        threads_.emplace_back(c, [this, c] {
            const std::string r = result([&] {
                tell([&] { c->entered = true; });
                wait([&] { return c->outcome != 0; }, 30000);
                return finish(c->outcome);
            });
            tell([&] { c->result = r.empty() ? "?" : r; });
        });
        if (!wait([&] { return c->entered || !c->result.empty(); })) return stuck();
        std::lock_guard<std::mutex> g(m_);
        return c->entered ? "running" : c->result;
    }

    std::string end(int id, std::string outcome) {
        if (stuck_) return "stuck";
        auto c = calls_.at(id);
        tell([&] { c->outcome = outcome[0]; });
        if (!wait([&] { return !c->result.empty(); })) return stuck();
        std::lock_guard<std::mutex> g(m_);
        return c->result;
    }

    // All threads call at the same moment: the clock answers once all have asked it, or after a while.
    std::vector<int> rush(int threads) {
        int asked = 0, in = 0, most = 0, ran = 0, decided = 0;
        bool open = false;
        tell([&] {
            hold_ = [&] {
                tell([&] { ++asked; });
                wait([&] { return asked >= threads || open; }, 100);
                tell([&] { open = true; });
            };
        });
        std::vector<std::thread> ts;
        for (int i = 0; i < threads; ++i)
            ts.emplace_back([&] {
                const std::string r = result([&] {
                    tell([&] {
                        ++ran;
                        ++decided;
                        most = std::max(most, ++in);
                    });
                    if (!wait([&] { return decided >= threads; })) stuck();
                    tell([&] { --in; });
                    return true;
                });
                if (r == "refused") tell([&] { ++decided; });
            });
        for (auto& t : ts) t.join();
        tell([&] { hold_ = nullptr; });
        return {ran, most};
    }

    // One thread asks for the state and is held up in the clock, while others start trial calls.
    std::vector<std::string> askWhileStarting() {
        bool asked = false, go = false, answered = false;
        std::string seen;
        std::thread::id asker;
        tell([&] {
            hold_ = [&] {
                {
                    std::lock_guard<std::mutex> g(m_);
                    if (std::this_thread::get_id() != asker) return;
                }
                tell([&] { asked = true; });
                wait([&] { return go; }, 30000);
            };
        });
        std::thread ask([&] {
            tell([&] { asker = std::this_thread::get_id(); });
            const std::string s = breaker_.state();
            tell([&] {
                seen = s;
                answered = true;
            });
        });
        wait([&] { return asked || answered; });
        std::vector<std::string> out{""};
        std::string firstResult;
        std::thread first([&] { firstResult = begin(-1); });
        wait([&] { return calls_.count(-1) && calls_[-1]->entered; }, 150);
        tell([&] { go = true; });
        ask.join();
        tell([&] { hold_ = nullptr; });
        first.join();
        out[0] = seen;
        out.push_back(firstResult);
        for (int i = 0; i < trials_; ++i) out.push_back(begin(-2 - i));
        for (int i = 0; i <= trials_; ++i) end(-1 - i, "S");
        return out;
    }
};
