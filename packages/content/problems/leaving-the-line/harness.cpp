// interview++ test harness for "leaving-the-line". Appended after the candidate's code in judged runs.
// Keeps the nodes alive until the end, so that a wrong leave() gives a wrong line and not a crash.
#include <cstddef>
#include <deque>
#include <vector>

class LineCheck {
    std::deque<::Node> nodes_;  // a deque never moves its elements
    ::Node* front_;
    std::size_t limit_;  // no line is longer, even if leave() made a loop

    std::vector<::Node*> walk() const {
        std::vector<::Node*> out;
        for (::Node* n = front_; n && out.size() < limit_; n = n->next) out.push_back(n);
        return out;
    }
    ::Node* add(int ticket, ::Node* next) {
        nodes_.push_back(::Node{});
        nodes_.back().ticket = ticket;
        nodes_.back().next = next;
        return &nodes_.back();
    }

public:
    explicit LineCheck(std::vector<int> tickets) : front_(nullptr), limit_(tickets.size() + 1) {
        front_ = add(0, nullptr);
        for (std::size_t i = tickets.size(); i-- > 0;) front_ = add(tickets[i], front_);
    }

    int leave(int i) {
        const std::vector<::Node*> before = walk();
        if (i < 0 || static_cast<std::size_t>(i) + 1 >= before.size()) return -1;  // the line is already broken
        ::Node* gone = ::Solution().leave(before[static_cast<std::size_t>(i)]);
        for (std::size_t k = 0; k < before.size(); ++k)
            if (before[k] == gone) {
                gone->ticket = -1;
                gone->next = nullptr;
                return static_cast<int>(k);
            }
        return -1;
    }
    void join(int ticket) {
        ::Node* end = walk().back();
        ++limit_;
        end->ticket = ticket;
        end->next = add(0, nullptr);
    }
    std::vector<int> line() {
        std::vector<int> out;
        for (const ::Node* n : walk()) out.push_back(n->ticket);
        return out;
    }
};
