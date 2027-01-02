// interview++ test harness for "clerks-in-the-archive". Appended after the candidate's code in judged runs.
// Plays the archives with a simulated clock and returns the candidate's total with the time and the peak it saw.
#include <algorithm>
#include <functional>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

namespace ipp_archive {
// Shared, because the candidate may keep a request longer than the call.
struct Clock {
    long long now = 0, questions = 0;
    void passTime(long long until) {
        if (until > now) {
            now = until;
            questions = 0;
        }
        if (now > 1'000'000) throw std::runtime_error("a million minutes have passed and the total is not there");
    }
};
class Counting : public ::Request {
    std::shared_ptr<Clock> clock_;
    long long end_;
    int result_;

public:
    Counting(std::shared_ptr<Clock> clock, long long end, int result)
        : clock_(std::move(clock)), end_(end), result_(result) {}
    bool isDone() override {
        if (++clock_->questions > 1'000'000)
            throw std::runtime_error("isDone() was called a million times without any time passing");
        return clock_->now >= end_;
    }
    int join() override {
        clock_->passTime(end_);
        return result_;
    }
};
}  // namespace ipp_archive

class ArchiveCheck {
public:
    std::vector<long long> totalPages(std::vector<std::vector<int>>& minutes, std::vector<std::vector<int>>& pages,
                                      int clerks) {
        auto clock = std::make_shared<ipp_archive::Clock>();
        std::vector<std::vector<long long>> ends(minutes.size());
        std::size_t peak = 0;
        std::vector<int> boxes;
        for (const auto& m : minutes) boxes.push_back(static_cast<int>(m.size()));
        const auto start = [&](int archive, int box) -> std::shared_ptr<::Request> {
            if (archive < 0 || archive >= static_cast<int>(boxes.size()) || box < 0 ||
                box >= boxes[static_cast<std::size_t>(archive)])
                throw std::runtime_error("start(" + std::to_string(archive) + ", " + std::to_string(box) +
                                         "): there is no such box");
            const auto a = static_cast<std::size_t>(archive), b = static_cast<std::size_t>(box);
            std::erase_if(ends[a], [&](long long e) { return e <= clock->now; });
            const long long end = clock->now + minutes[a][b];
            ends[a].push_back(end);
            peak = std::max(peak, ends[a].size());
            return std::make_shared<ipp_archive::Counting>(clock, end, pages[a][b]);
        };
        const auto wait = [&](int length) {
            if (length < 1) throw std::runtime_error("wait() needs at least 1 minute");
            clock->passTime(clock->now + length);
        };
        const long long total = ::Solution().totalPages(boxes, clerks, start, wait);
        return {total, clock->now, static_cast<long long>(peak)};
    }
};
