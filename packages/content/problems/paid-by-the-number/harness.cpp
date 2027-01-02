// interview++ test harness for "paid-by-the-number". Appended after the candidate's code in judged runs.
// Carries the telegrams with a simulated clock, counts the numbers in them and returns what shed 0 reported.
#include <functional>
#include <memory>
#include <queue>
#include <stdexcept>
#include <string>
#include <tuple>
#include <vector>

class TelegramCheck {
    struct Telegram {
        long long time, made;
        int from, to;
        std::vector<int> numbers;
        bool operator<(const Telegram& o) const { return std::tie(time, made) > std::tie(o.time, o.made); }
    };

public:
    std::vector<int> middleWeight(std::vector<std::vector<int>>& weights, int seed) {
        const int sheds = static_cast<int>(weights.size());
        const long long limit = 200LL * sheds;
        long long now = 0, made = 0, paid = 0, random = seed;
        std::priority_queue<Telegram> events;
        std::vector<int> reports;
        std::string broken;
        const auto stop = [&](const std::string& why) {
            if (broken.empty()) broken = why;
            throw std::runtime_error(broken);
        };
        std::vector<std::unique_ptr<::Shed>> programs;
        for (int me = 0; me < sheds; ++me)
            programs.push_back(std::make_unique<::Shed>(
                me, sheds, weights[static_cast<std::size_t>(me)],
                [&, me](int to, std::vector<int> numbers) {
                    if (to < 0 || to >= sheds || to == me)
                        stop("shed " + std::to_string(me) + " cannot send a telegram to " + std::to_string(to));
                    if (numbers.empty()) stop("a telegram needs at least one number");
                    paid += static_cast<long long>(numbers.size());
                    if (paid > limit)
                        stop("the telegrams cost more than " + std::to_string(limit) + ", the limit for " +
                             std::to_string(sheds) + " sheds");
                    random = (random * 1103515245LL + 12345) % (1LL << 31);
                    events.push({now + 1 + (random >> 16) % 50, ++made, me, to, std::move(numbers)});
                },
                [&, me](int weight) {
                    if (me != 0)
                        stop("shed " + std::to_string(me) + " called report(), which only shed 0 may do");
                    if (reports.size() < 10) reports.push_back(weight);
                }));
        for (auto& p : programs) p->start();
        while (!events.empty()) {
            const Telegram t = events.top();
            events.pop();
            now = t.time;
            programs[static_cast<std::size_t>(t.to)]->receive(t.from, t.numbers);
        }
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        return reports;
    }
};
