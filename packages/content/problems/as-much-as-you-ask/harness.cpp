// interview++ test harness for "as-much-as-you-ask". Appended after the candidate's code in judged
// runs. Cuts the log into chunks and counts how often the candidate's reader asks for one.
#include <algorithm>
#include <functional>
#include <memory>
#include <string>

class ReaderCheck {
    std::shared_ptr<int> fetches_ = std::make_shared<int>(0);
    ::Reader reader_;

    static std::function<std::string()> source(const std::string& text, int times, int size,
                                               std::shared_ptr<int> fetches) {
        auto log = std::make_shared<std::string>();
        for (int i = 0; i < times; i++) *log += text;
        return [log, size, fetches]() -> std::string {
            const std::size_t start = static_cast<std::size_t>(*fetches) * size;
            ++*fetches;
            return log->substr(std::min(start, log->size()), size);
        };
    }

public:
    ReaderCheck(std::string text, int times, int size)
        : reader_(source(text, times, size, fetches_), size) {}

    std::string read(int n) { return reader_.read(n); }

    std::string readMany(int n, int count) {
        std::string last;
        for (int i = 0; i < count; i++) last = reader_.read(n);
        return last;
    }

    int fetches() const { return *fetches_; }
};
