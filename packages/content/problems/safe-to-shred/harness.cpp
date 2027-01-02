// interview++ test harness for "safe-to-shred". Appended after the candidate's code in judged runs.
// Drives the candidate's Shredder, also with real threads on a linked list, and returns what it saw. Pages of the
// race are only marked as shredded and never freed, so that a reader standing on one can be counted.
#include <atomic>
#include <functional>
#include <memory>
#include <thread>
#include <vector>

class ShredCheck {
    int readers_;
    std::vector<int> shredded_;
    std::unique_ptr<::Shredder> shredder_;

    struct Page {
        std::atomic<int> next{-1};
        std::atomic<int> shreds{0};
    };

public:
    explicit ShredCheck(int readers)
        : readers_(readers),
          shredder_(std::make_unique<::Shredder>(readers, [this](int page) { shredded_.push_back(page); })) {}
    ShredCheck(const ShredCheck&) = delete;
    ShredCheck& operator=(const ShredCheck&) = delete;

    void enter(int reader) { shredder_->enter(reader); }
    void leave(int reader) { shredder_->leave(reader); }
    void retire(int page) { shredder_->retire(page); }
    std::vector<int> collect() {
        shredded_.clear();
        shredder_->collect();
        return shredded_;
    }
    void retireMany(int first, int count) {
        for (int i = 0; i < count; ++i) shredder_->retire(first + i);
    }
    int collectOften(int times) {
        shredded_.clear();
        for (int i = 0; i < times; ++i) shredder_->collect();
        return static_cast<int>(shredded_.size());
    }

    std::vector<int> race(int rounds) {
        const int length = 12;
        std::vector<Page> pages(static_cast<std::size_t>(length + rounds));
        auto at = [&](int i) -> Page& { return pages[static_cast<std::size_t>(i)]; };
        std::atomic<int> head{0}, stoodOnShredded{0};
        for (int i = 0; i + 1 < length; ++i) at(i).next = i + 1;
        ::Shredder shredder(readers_, [&](int page) {
            if (page >= 0 && page < length + rounds) ++at(page).shreds;
        });
        std::atomic<bool> over{false};
        std::vector<std::thread> threads;
        for (int r = 0; r < readers_; ++r)
            threads.emplace_back([&, r] {
                while (!over) {
                    shredder.enter(r);
                    for (int i = head; i >= 0; i = at(i).next) {
                        if ((i + r) % 2 == 0) std::this_thread::yield();
                        if (at(i).shreds > 0) ++stoodOnShredded;
                    }
                    shredder.leave(r);
                }
            });
        std::vector<int> removed;
        for (int k = 0; k < rounds; ++k) {
            std::atomic<int>* link = &head;
            for (int skip = k * 7 % length; skip > 0; --skip) link = &at(*link).next;
            const int page = *link;
            link->store(at(page).next);  // the page keeps its own link, for readers who stand on it
            shredder.retire(page);
            removed.push_back(page);
            at(length + k).next = head.load();
            head = length + k;
            shredder.collect();
            if (k % 2 == 0) std::this_thread::yield();
        }
        over = true;
        for (auto& t : threads) t.join();
        shredder.collect();
        int never = 0, again = 0;
        for (int page : removed) {
            never += at(page).shreds == 0 ? 1 : 0;
            again += at(page).shreds > 1 ? 1 : 0;
        }
        return {stoodOnShredded, never, again};
    }
};
