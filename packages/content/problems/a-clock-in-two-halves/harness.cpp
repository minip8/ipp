// interview++ test harness for "a-clock-in-two-halves". Appended after the candidate's code in judged
// runs. Simulates the counter; it moves only when a register is read.
#include <cstddef>
#include <cstdint>
#include <functional>
#include <limits>
#include <stdexcept>
#include <vector>

class ClockCheck {
public:
    long long timeOutsideCall(long long high, long long low, std::vector<long long> ticks) {
        const std::uint64_t start = (static_cast<std::uint64_t>(high) << 32) + static_cast<std::uint64_t>(low);
        std::uint64_t now = start;
        std::size_t reads = 0;
        const auto read = [&] {
            if (++reads > 20) throw std::runtime_error("more than 20 reads of a register in one call");
            now += reads <= ticks.size() ? static_cast<std::uint64_t>(ticks[reads - 1]) : 1;
            return now;
        };
        const std::function<std::uint32_t()> readHigh = [&] { return static_cast<std::uint32_t>(read() >> 32); };
        const std::function<std::uint32_t()> readLow = [&] { return static_cast<std::uint32_t>(read()); };
        const std::uint64_t got = ::Solution().readTime(readHigh, readLow);
        if (reads > 20) throw std::runtime_error("more than 20 reads of a register in one call");
        if (got >= start && got <= now) return 0;
        const std::uint64_t far = got < start ? start - got : got - now;
        constexpr std::uint64_t most = std::numeric_limits<long long>::max();
        const long long distance = static_cast<long long>(far < most ? far : most);
        return got < start ? -distance : distance;
    }
};
