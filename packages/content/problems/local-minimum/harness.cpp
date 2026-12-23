// interview++ test harness for "local-minimum". Appended after the candidate's code in judged runs.
// Builds at() over the test's array and returns the candidate's own answer; breaking the reading
// rules throws. Each test has a single local minimum, so the judge can compare answers directly.
#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

class LocalMinimumCheck {
public:
    int findLocalMinimum(std::vector<int>& nums) {
        const int n = static_cast<int>(nums.size());
        int bits = 0;
        while ((1LL << bits) < static_cast<long long>(n) + 1) ++bits;  // ceil(log2(n + 1))
        const int budget = 3 * bits + 3;
        int calls = 0;
        std::string broken;
        std::function<int(int)> at = [&](int i) -> int {
            if (broken.empty() && (i < 0 || i >= n))
                broken = "at(" + std::to_string(i) + ") is outside 0.." + std::to_string(n - 1);
            if (broken.empty() && ++calls > budget)
                broken = "at() was called more than " + std::to_string(budget) +
                         " times, the limit for n = " + std::to_string(n);
            if (!broken.empty()) throw std::runtime_error(broken);
            return nums[i];
        };
        const int answer = ::Solution().findLocalMinimum(n, at);
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        return answer;
    }
};
