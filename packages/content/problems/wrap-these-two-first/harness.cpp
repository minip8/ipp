// interview++ test harness for "wrap-these-two-first". Appended after the candidate's code in judged runs.
// Gives the candidate a lookup that really blocks, and returns the answer with what the lookups observed.
#include <algorithm>
#include <chrono>
#include <condition_variable>
#include <memory>
#include <mutex>
#include <stdexcept>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

namespace ipp_bouquet {
class Service {
    std::unordered_map<int, int> index_;
    std::vector<int> minutes_;
    int full_, slow_;  // slow_ is -1 if no lookup is slow
    std::mutex m_;
    std::condition_variable changed_;
    int calls_ = 0, running_ = 0, peak_ = 0, ended_ = 0, beforeSlow_ = 0;
    bool gaveUp_ = false;

    // Waits for what a correct solution will do, as long as anything still happens.
    template <class F>
    void waitUntil(std::unique_lock<std::mutex>& lock, F done) {
        while (!done() && !gaveUp_) {
            const int news = calls_ + ended_;
            if (changed_.wait_for(lock, std::chrono::milliseconds(1000)) == std::cv_status::timeout &&
                news == calls_ + ended_ && !done()) {
                gaveUp_ = true;
                changed_.notify_all();
            }
        }
    }

public:
    Service(const std::vector<int>& orders, const std::vector<int>& minutes, int full, int slow)
        : minutes_(minutes), full_(full), slow_(slow) {
        for (std::size_t i = 0; i < orders.size(); ++i) index_[orders[i]] = static_cast<int>(i);
    }

    int arrival(int order) {
        const auto it = index_.find(order);
        if (it == index_.end()) throw std::invalid_argument("there is no order " + std::to_string(order));
        const int i = it->second;
        bool first = false;
        {
            std::unique_lock lock(m_);
            first = ++calls_ <= full_;
            peak_ = std::max(peak_, ++running_);
            changed_.notify_all();
            if (i == slow_) {
                waitUntil(lock, [&] { return ended_ >= static_cast<int>(minutes_.size()) - 1; });
                beforeSlow_ = ended_;
            } else if (first && slow_ < 0) {
                waitUntil(lock, [&] { return peak_ >= full_; });
            }
        }
        // The first ones stay a little longer, so that one call too many shows.
        if (slow_ < 0) std::this_thread::sleep_for(std::chrono::microseconds(first ? 20000 : 200 * (i * 7 % 5)));
        {
            std::lock_guard lock(m_);
            --running_;
            ++ended_;
            changed_.notify_all();
        }
        const int minutes = minutes_[static_cast<std::size_t>(i)];
        if (minutes < 0) throw std::runtime_error("the service cannot tell");
        return minutes;
    }

    std::vector<int> counts() {
        std::lock_guard lock(m_);
        return {calls_, peak_};
    }
    int beforeSlow() {
        std::lock_guard lock(m_);
        return beforeSlow_;
    }
};
}  // namespace ipp_bouquet

class BouquetCheck {
public:
    // The service is shared, because the candidate may leave threads behind.
    std::vector<std::vector<int>> firstTwo(std::vector<int>& orders, std::vector<int>& minutes, int atOnce) {
        auto service = std::make_shared<ipp_bouquet::Service>(
            orders, minutes, std::min(atOnce, static_cast<int>(orders.size())), -1);
        const std::vector<int> answer =
            ::Solution().firstTwo(orders, atOnce, [service](int order) { return service->arrival(order); });
        return {answer, service->counts()};
    }

    std::vector<std::vector<int>> withSlowLookup(std::vector<int>& orders, std::vector<int>& minutes, int atOnce,
                                                 int slow) {
        auto service = std::make_shared<ipp_bouquet::Service>(orders, minutes, 0, slow);
        const std::vector<int> answer =
            ::Solution().firstTwo(orders, atOnce, [service](int order) { return service->arrival(order); });
        return {answer, {service->beforeSlow()}};
    }
};
