// interview++ test harness for "local-minimum". Appended after the candidate's code in judged runs.
// Builds at() over the test's array, counts the candidate's probes and checks the answer.
#include <functional>
#include <string>
#include <vector>

class LocalMinimumCheck {
public:
    std::string check(std::vector<int>& nums) {
        const int n = static_cast<int>(nums.size());
        int bits = 0;
        while ((1LL << bits) < static_cast<long long>(n) + 1) ++bits;  // ceil(log2(n + 1))
        const long long budget = 3LL * bits + 3;
        long long probes = 0;
        int outside = 0;
        bool readOutside = false;
        std::function<int(int)> at = [&](int i) -> int {
            ++probes;
            if (i < 0 || i >= n) {
                if (!readOutside) outside = i;
                readOutside = true;
                return 0;
            }
            return nums[i];
        };
        const int i = ::Solution().findLocalMinimum(n, at);
        if (readOutside) return "read at(" + std::to_string(outside) + "), outside 0.." + std::to_string(n - 1);
        if (probes > budget)
            return "used " + std::to_string(probes) + " probes; at most " + std::to_string(budget) +
                   " are allowed for n = " + std::to_string(n);
        if (i < 0 || i >= n) return "returned " + std::to_string(i) + ", outside 0.." + std::to_string(n - 1);
        if ((i > 0 && nums[i] > nums[i - 1]) || (i < n - 1 && nums[i] > nums[i + 1]))
            return "index " + std::to_string(i) + " is not a local minimum";
        return "ok";
    }
};
