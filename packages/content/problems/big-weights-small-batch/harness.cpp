// interview++ test harness for "big-weights-small-batch". Appended after the candidate's code in
// judged runs. Returns the candidate's matrix, or a weighted sum of each of its rows.
#include <cstddef>
#include <cstdint>
#include <stdexcept>
#include <vector>

class ProductCheck {
    static constexpr std::uint32_t kOld = 0xA5A5A5A5u;
    static constexpr std::size_t kGuard = 64;

    static std::vector<std::uint32_t> run(const std::vector<std::uint32_t>& a, const std::vector<std::uint32_t>& b,
                                          int rows, int inner, int cols) {
        const std::size_t size = static_cast<std::size_t>(rows) * static_cast<std::size_t>(cols);
        std::vector<std::uint32_t> c(size + 2 * kGuard, kOld);
        ::Solution().multiply(a.data(), b.data(), c.data() + kGuard, rows, inner, cols);
        for (std::size_t i = 0; i < kGuard; i++)
            if (c[i] != kOld || c[kGuard + size + i] != kOld) throw std::runtime_error("multiply() wrote outside c");
        return std::vector<std::uint32_t>(c.begin() + kGuard, c.end() - kGuard);
    }

    static std::vector<std::uint32_t> flat(const std::vector<std::vector<int>>& m) {
        std::vector<std::uint32_t> out;
        for (const auto& row : m)
            for (int x : row) out.push_back(static_cast<std::uint32_t>(x));
        return out;
    }

public:
    std::vector<std::vector<long long>> product(std::vector<std::vector<int>>& a, std::vector<std::vector<int>>& b) {
        const std::size_t cols = b[0].size();
        const auto c = run(flat(a), flat(b), static_cast<int>(a.size()), static_cast<int>(b.size()), static_cast<int>(cols));
        std::vector<std::vector<long long>> out(a.size());
        for (std::size_t i = 0; i < c.size(); i++) out[i / cols].push_back(c[i]);
        return out;
    }

    std::vector<long long> checksums(int rows, int inner, int cols, int seed) {
        const auto r = static_cast<std::size_t>(rows), m = static_cast<std::size_t>(inner), n = static_cast<std::size_t>(cols);
        std::vector<std::uint32_t> a(r * m), b(m * n);
        std::uint32_t x = static_cast<std::uint32_t>(seed);
        for (auto& v : a) v = x = x * 1664525u + 1013904223u;
        for (auto& v : b) v = x = x * 1664525u + 1013904223u;
        const auto c = run(a, b, rows, inner, cols);
        std::vector<long long> out;
        for (std::size_t i = 0; i < r; i++) {
            std::uint32_t sum = 0;
            for (std::size_t j = 0; j < n; j++) sum += static_cast<std::uint32_t>(j + 1) * c[i * n + j];
            out.push_back(sum);
        }
        return out;
    }
};
