// interview++ test harness for "sheep-with-the-bell". Appended after the candidate's code in judged
// runs. Plays one search for each given post and returns the candidate's answers; breaking the
// listening rules throws.
#include <cstdlib>
#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

class SheepCheck {
public:
    std::vector<int> findSheep(int n, std::vector<int>& sheep) {
        int budget = 2;
        for (long long m = static_cast<long long>(n) + 1; m > 0; m /= 2) ++budget;  // floor(log2(n + 1)) + 3
        std::vector<int> answers;
        for (const int post : sheep) {
            int calls = 0;
            long long last = 0;
            std::string broken;
            std::function<int(long long)> listen = [&](long long x) -> int {
                if (broken.empty() && (x < -10'000'000'000 || x > 10'000'000'000))
                    broken = "listen(" + std::to_string(x) + ") is too far away";
                if (broken.empty() && ++calls > budget)
                    broken = "listen() was called more than " + std::to_string(budget) +
                             " times, the limit for n = " + std::to_string(n);
                if (!broken.empty()) throw std::runtime_error(broken);
                const long long now = std::llabs(x - post), before = calls == 1 ? now : last;
                last = now;
                return now < before ? 1 : now > before ? -1 : 0;
            };
            answers.push_back(::Solution().findSheep(n, listen));
            if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        }
        return answers;
    }
};
