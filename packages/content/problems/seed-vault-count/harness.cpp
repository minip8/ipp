// interview++ test harness for "seed-vault-count". Appended after the candidate's code in judged runs.
// Builds peek() over the test's drawers and returns the candidate's own answer; a bad address throws.
#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

class SeedVaultCheck {
public:
    long long countSeeds(std::vector<int>& levels, std::vector<int>& drawers) {
        const std::vector<int> sizes = levels;
        std::string broken;
        std::function<int(const std::vector<int>&)> peek = [&](const std::vector<int>& address) -> int {
            if (!broken.empty()) throw std::runtime_error(broken);
            bool known = address.size() == sizes.size();
            size_t at = 0;
            for (size_t d = 0; known && d < sizes.size(); ++d) {
                known = address[d] >= 0 && address[d] < sizes[d];
                at = at * sizes[d] + address[d];
            }
            if (!known) {
                broken = "peek([";
                for (size_t d = 0; d < address.size() && d < 20; ++d)
                    broken += (d ? ", " : "") + std::to_string(address[d]);
                broken += address.size() == sizes.size()
                              ? "]): there is no such drawer"
                              : "]): an address has " + std::to_string(sizes.size()) + " numbers here";
                throw std::runtime_error(broken);
            }
            return drawers[at];
        };
        const long long answer = ::Solution().countSeeds(levels, peek);
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        return answer;
    }
};
