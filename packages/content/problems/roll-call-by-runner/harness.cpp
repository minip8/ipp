// interview++ test harness for "roll-call-by-runner". Appended after the candidate's code in judged runs.
// Plays the runners with a simulated clock and returns what camp 0 reported.
#include <algorithm>
#include <functional>
#include <map>
#include <memory>
#include <queue>
#include <set>
#include <stdexcept>
#include <string>
#include <tuple>
#include <utility>
#include <vector>

namespace ipp_runner {
struct Event {
    long long time;
    bool wake;  // in one minute, reminders come after the runners
    long long made;
    std::function<void()> call;
    bool operator<(const Event& o) const { return std::tie(time, wake, made) > std::tie(o.time, o.wake, o.made); }
};
struct Report {
    std::string question, answer;
    long long time;
};

class World {
    static constexpr int kMaxEvents = 300000;
    static constexpr int kMaxTime = 5'000'000;
    static constexpr int kAfter = 3000;  // minutes to go on after the last answer, to see a second report
    const std::vector<int>&parents_, &minutes_;
    long long seed_;  // -1: a calm day
    long long now_ = 0, made_ = 0;
    std::priority_queue<Event> events_;
    std::map<std::pair<int, int>, int> lostInARow_;
    std::vector<std::unique_ptr<::Camp>> camps_;

    int random(int n) {
        seed_ = (seed_ * 1103515245LL + 12345) % (1LL << 31);
        return static_cast<int>((seed_ >> 16) % n);
    }
    void add(long long delay, std::function<void()> call, bool wake = false) {
        events_.push({now_ + delay, wake, ++made_, std::move(call)});
    }
    void deliver(int delay, int from, int to, const std::string& text) {
        add(delay, [this, from, to, text] { camps_[static_cast<std::size_t>(to)]->receive(from, text); });
    }
    void send(int me, int to, const std::string& text) {
        const auto at = [&](int i) { return parents_[static_cast<std::size_t>(i)]; };
        if (to < 0 || to >= static_cast<int>(parents_.size()) || (at(me) != to && at(to) != me))
            throw std::runtime_error("camp " + std::to_string(me) + " cannot send a runner to " + std::to_string(to));
        ++texts;
        if (seed_ < 0) {
            deliver(minutes_[static_cast<std::size_t>(std::max(me, to))], me, to, text);
            return;
        }
        int& row = lostInARow_[{me, to}];
        if (row < 3 && random(10) < 4) {
            ++row;
            return;
        }
        row = 0;
        deliver(1 + random(10), me, to, text);
        if (random(10) < 3) deliver(1 + random(10), me, to, text);
    }

public:
    long long texts = 0;
    std::vector<Report> reports;

    World(const std::vector<int>& parents, const std::vector<int>& minutes, long long seed)
        : parents_(parents), minutes_(minutes), seed_(seed) {
        const int n = static_cast<int>(parents.size());
        std::vector<std::vector<int>> children(parents.size());
        for (int i = 1; i < n; ++i)
            children[static_cast<std::size_t>(parents[static_cast<std::size_t>(i)])].push_back(i);
        for (int i = 0; i < n; ++i)
            camps_.push_back(std::make_unique<::Camp>(
                i, parents[static_cast<std::size_t>(i)], children[static_cast<std::size_t>(i)],
                [this, i](int to, std::string text) { send(i, to, text); },
                [this, i](int minutes) {
                    if (minutes < 1) throw std::runtime_error("remind() needs at least 1 minute");
                    add(minutes, [this, i] { camps_[static_cast<std::size_t>(i)]->wake(); }, true);
                },
                [this, i](std::string question, std::string answer) {
                    if (i != 0)
                        throw std::runtime_error("camp " + std::to_string(i) +
                                                 " called report(), which only camp 0 may do");
                    reports.push_back({question, answer, now_});
                }));
    }
    World(const World&) = delete;

    void run(const std::vector<std::string>& questions) {
        for (std::size_t i = 0; i < questions.size(); ++i)
            add(3 * static_cast<long long>(i), [this, q = questions[i]] { camps_[0]->ask(q); });
        long long end = -1;
        for (int i = 0; i < kMaxEvents && !events_.empty(); ++i) {
            const Event e = events_.top();
            if (e.time > (end >= 0 ? end : kMaxTime)) break;
            events_.pop();
            now_ = e.time;
            e.call();
            if (end >= 0) continue;
            std::set<std::string> open(questions.begin(), questions.end());
            for (const Report& r : reports) open.erase(r.question);
            if (open.empty()) end = now_ + kAfter;
        }
    }
};
}  // namespace ipp_runner

class RunnerCheck {
    std::vector<int> parents_, minutes_;

public:
    RunnerCheck(std::vector<int>& parents, std::vector<int>& minutes) : parents_(parents), minutes_(minutes) {}

    std::vector<std::string> calm(std::string question) {
        ipp_runner::World world(parents_, minutes_, -1);
        world.run({question});
        std::vector<std::string> out;
        for (const auto& r : world.reports)
            out.push_back(r.question + ": " + r.answer + " at minute " + std::to_string(r.time));
        out.push_back(std::to_string(world.texts) + " texts");
        return out;
    }

    std::vector<std::string> rough(std::vector<std::string>& questions, int seed) {
        ipp_runner::World world(parents_, minutes_, seed);
        world.run(questions);
        std::vector<std::string> out;
        for (const auto& r : world.reports) out.push_back(r.question + ": " + r.answer);
        std::sort(out.begin(), out.end());
        return out;
    }
};
