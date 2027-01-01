// interview++ test harness for "batches-on-the-belt". Appended after the candidate's code in judged
// runs. Builds read() over the test's batches and returns the candidate's own answer; breaking the
// reading rules throws.
#include <algorithm>
#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

class BatchesCheck {
public:
    int countBatches(std::vector<std::vector<int>>& batches) {
        std::vector<int> starts;
        int n = 0;
        for (auto& b : batches) {
            starts.push_back(n);
            n += b[1];
        }
        int bits = 0;
        while ((1LL << bits) < static_cast<long long>(n) + 1) ++bits;  // ceil(log2(n + 1))
        const long long budget = static_cast<long long>(batches.size()) * (2 * bits + 3);
        long long calls = 0;
        std::string broken;
        std::function<int(int)> read = [&](int i) -> int {
            if (broken.empty() && (i < 0 || i >= n))
                broken = "read(" + std::to_string(i) + ") is outside 0.." + std::to_string(n - 1);
            if (broken.empty() && ++calls > budget)
                broken = "read() was called more than " + std::to_string(budget) + " times, the limit for this belt";
            if (!broken.empty()) throw std::runtime_error(broken);
            return batches[std::upper_bound(starts.begin(), starts.end(), i) - starts.begin() - 1][0];
        };
        const int answer = ::Solution().countBatches(n, read);
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        return answer;
    }
};
