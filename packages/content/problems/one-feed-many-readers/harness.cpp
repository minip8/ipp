// interview++ test harness for "one-feed-many-readers". Appended after the candidate's code in
// judged runs. Plays the feed, counts how often it is asked and how many of its values exist.
#include <functional>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

class FanOutCheck {
    // Outlives this object: the last values may be destroyed together with the readers.
    struct Counts {
        int pulls = 0;
        int held = 0;
    };
    std::shared_ptr<Counts> counts_ = std::make_shared<Counts>();
    std::vector<::Reader> readers_;

public:
    FanOutCheck(std::vector<int>& values, int times, int n)
        : readers_(::fanOut(
              [values, left = values.size() * times, at = std::size_t{0},
               counts = counts_]() mutable -> ::Value {
                  counts->pulls++;
                  if (at == left) return nullptr;
                  counts->held++;
                  return ::Value(new int(values[at++ % values.size()]), [counts](const int* p) {
                      counts->held--;
                      delete p;
                  });
              },
              n)) {
        if (readers_.size() != static_cast<std::size_t>(n))
            throw std::runtime_error("fanOut() returned " + std::to_string(readers_.size()) +
                                     " readers instead of " + std::to_string(n));
    }

    int read(int reader) {
        ::Value value = readers_.at(reader).next();
        return value ? *value : -1;
    }

    long long readMany(int reader, int count) {
        ::Reader& r = readers_.at(reader);
        long long total = 0;
        for (int i = 0; i < count; i++) {
            ::Value value = r.next();
            if (!value) break;
            total += *value;
        }
        return total;
    }

    int pulls() const { return counts_->pulls; }

    int held() const { return counts_->held; }
};
