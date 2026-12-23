// interview++ test harness for "local-minimum-2d". Appended after the candidate's code in judged
// runs. Builds at() over the test's grid and returns the candidate's own answer; breaking the
// reading rules throws. Each test has a single local minimum, so the judge can compare directly.
#include <algorithm>
#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

class GridMinimumCheck {
public:
    std::vector<int> findLocalMinimum(std::vector<std::vector<int>>& grid) {
        const int rows = static_cast<int>(grid.size());
        const int cols = static_cast<int>(grid[0].size());
        const int m = std::max(rows, cols);
        int bits = 0;
        while ((1LL << bits) < static_cast<long long>(m) + 1) ++bits;  // ceil(log2(m + 1))
        const int budget = (m + 2) * (bits + 1);
        const std::string size = std::to_string(rows) + " x " + std::to_string(cols) + " grid";
        int calls = 0;
        std::string broken;
        std::function<int(int, int)> at = [&](int r, int c) -> int {
            if (broken.empty() && (r < 0 || r >= rows || c < 0 || c >= cols))
                broken = "at(" + std::to_string(r) + ", " + std::to_string(c) + ") is outside the " + size;
            if (broken.empty() && ++calls > budget)
                broken = "at() was called more than " + std::to_string(budget) + " times, the limit for a " + size;
            if (!broken.empty()) throw std::runtime_error(broken);
            return grid[r][c];
        };
        const std::vector<int> answer = ::Solution().findLocalMinimum(rows, cols, at);
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        return answer;
    }
};
