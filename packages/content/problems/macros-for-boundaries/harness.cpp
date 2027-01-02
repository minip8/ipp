// interview++ test harness for "macros-for-boundaries". Appended after the candidate's code in judged
// runs. Uses ROUND_UP and ROUND_DOWN in the expressions which the statement lists.
#include <cstdint>
#include <vector>

class MacroCheck {
    using U64 = std::uint64_t;
    int calls_ = 0;
    U64 next() {
        ++calls_;
        return 21;
    }

public:
    long long up(long long x_, int a_) {
        const U64 x = static_cast<U64>(x_);
        const unsigned a = static_cast<unsigned>(a_);
        return static_cast<long long>(ROUND_UP(x, a));
    }
    long long down(long long x_, int a_) {
        const U64 x = static_cast<U64>(x_);
        const unsigned a = static_cast<unsigned>(a_);
        return static_cast<long long>(ROUND_DOWN(x, a));
    }
    long long upOfChoice(bool big, long long x_, long long y_, int k) {
        const U64 x = static_cast<U64>(x_), y = static_cast<U64>(y_);
        return static_cast<long long>(ROUND_UP(big ? x : y, 1 << k));
    }
    long long downOfUnion(long long x_, long long y_, int k) {
        const U64 x = static_cast<U64>(x_), y = static_cast<U64>(y_);
        return static_cast<long long>(ROUND_DOWN(x | y, 1u << k));
    }
    long long gap(long long x_, int a_) {
        const U64 x = static_cast<U64>(x_);
        const unsigned a = static_cast<unsigned>(a_);
        const U64 result = ROUND_UP(x, a) - ROUND_DOWN(x, a);
        return static_cast<long long>(result);
    }
    long long unused(long long total_, long long x_, int a_) {
        const U64 total = static_cast<U64>(total_), x = static_cast<U64>(x_);
        const unsigned a = static_cast<unsigned>(a_);
        const U64 result = total - 2 * ROUND_UP(x, a);
        return static_cast<long long>(result);
    }
    std::vector<int> evaluations() {
        std::vector<int> out;
        calls_ = 0;
        U64 sink = ROUND_UP(next(), 8);
        out.push_back(calls_);
        calls_ = 0;
        sink += ROUND_DOWN(next(), 8);
        out.push_back(calls_);
        (void)sink;
        return out;
    }
};
