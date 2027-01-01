// interview++ test harness for "leak-in-the-ducts". Appended after the candidate's code in judged
// runs. Moves the crawler over the test's map and returns the candidate's own answer together with
// the cell where the crawler ended; breaking the rules throws.
#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

class DuctCheck {
public:
    std::vector<int> findLeak(std::vector<std::string>& ducts, std::vector<int>& start) {
        const int rows = static_cast<int>(ducts.size());
        const int cols = static_cast<int>(ducts[0].size());
        int r = start[0], c = start[1], calls = 0;
        std::string broken;
        std::function<bool(char)> move = [&](char d) -> bool {
            ++calls;
            if (broken.empty()) {
                if (d != 'U' && d != 'D' && d != 'L' && d != 'R')
                    broken = "move(): the direction must be 'U', 'D', 'L' or 'R'";
                else if (calls > 5000)
                    broken = "move() was called more than 5000 times";
            }
            if (!broken.empty()) throw std::runtime_error(broken);
            const int nr = r + (d == 'D') - (d == 'U');
            const int nc = c + (d == 'R') - (d == 'L');
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || ducts[nr][nc] == '#') return false;
            r = nr;
            c = nc;
            return true;
        };
        std::function<bool()> atLeak = [&]() -> bool { return ducts[r][c] == 'X'; };
        const bool found = ::Solution().findLeak(move, atLeak);
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        return {found ? 1 : 0, r, c};
    }
};
