// interview++ test harness for "local-minimum-2d". Appended after the candidate's code in judged
// runs. Builds at() over the test's grid, counts the candidate's probes and checks the answer.
#include <algorithm>
#include <functional>
#include <string>
#include <vector>

class GridMinimumCheck {
public:
    std::string check(std::vector<std::vector<int>>& grid) {
        const int rows = static_cast<int>(grid.size());
        const int cols = static_cast<int>(grid[0].size());
        const long long m = std::max(rows, cols);
        int bits = 0;
        while ((1LL << bits) < m + 1) ++bits;  // ceil(log2(m + 1))
        const long long budget = (m + 2) * (bits + 1);
        long long probes = 0;
        bool readOutside = false;
        std::string outside;
        std::function<int(int, int)> at = [&](int r, int c) -> int {
            ++probes;
            if (r < 0 || r >= rows || c < 0 || c >= cols) {
                if (!readOutside) outside = std::to_string(r) + ", " + std::to_string(c);
                readOutside = true;
                return 0;
            }
            return grid[r][c];
        };
        const std::vector<int> p = ::Solution().findLocalMinimum(rows, cols, at);
        const std::string size = std::to_string(rows) + " x " + std::to_string(cols);
        if (readOutside) return "read at(" + outside + "), outside the " + size + " grid";
        if (probes > budget)
            return "used " + std::to_string(probes) + " probes; at most " + std::to_string(budget) +
                   " are allowed for a " + size + " grid";
        if (p.size() != 2) return "returned " + std::to_string(p.size()) + " numbers, not [r, c]";
        const int r = p[0], c = p[1];
        const std::string cell = "[" + std::to_string(r) + ", " + std::to_string(c) + "]";
        if (r < 0 || r >= rows || c < 0 || c >= cols) return "returned " + cell + ", outside the grid";
        const int dr[] = {-1, 1, 0, 0}, dc[] = {0, 0, -1, 1};
        for (int k = 0; k < 4; k++) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] < grid[r][c])
                return "cell " + cell + " is not a local minimum";
        }
        return "ok";
    }
};
