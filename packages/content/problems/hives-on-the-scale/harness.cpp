// interview++ test harness for "hives-on-the-scale". Appended after the candidate's code in judged runs.
// Builds the large logs, which would not fit into the tests, and returns the rows, or for a large log a digest of them.
#include <cstddef>
#include <cstdint>
#include <vector>

class HiveCheck {
public:
    std::vector<std::vector<long long>> summary(std::vector<int>& hive, std::vector<int>& grams) {
        return ::HiveLog().summary(hive, grams);
    }

    std::vector<long long> largeLog(int entries, int hives, int spread, int seed) {
        std::uint64_t x = static_cast<std::uint64_t>(seed);
        const auto next = [&x](int below) {
            x = x * 6364136223846793005ULL + 1442695040888963407ULL;
            return static_cast<int>((x >> 33) % static_cast<std::uint64_t>(below));
        };
        std::vector<int> hive, grams;
        for (int i = 0; i < entries; ++i) {
            hive.push_back(1 + next(hives));
            grams.push_back(next(spread));
        }
        const std::vector<std::vector<long long>> rows = ::HiveLog().summary(hive, grams);
        std::vector<long long> out{static_cast<long long>(rows.size())};
        for (std::size_t i = 0; i < rows.size() && i < 2; ++i)
            for (std::size_t j = 0; j < rows[i].size() && j < 6; ++j) out.push_back(rows[i][j]);
        std::uint64_t digest = 0;
        for (const auto& row : rows)
            for (long long v : row)
                digest = (digest * 1000003 + static_cast<std::uint64_t>(v) % 1000000007) % 1000000007;
        out.push_back(static_cast<long long>(digest));
        return out;
    }
};
