// interview++ test harness for "keep-the-batch-full". Appended after the candidate's code in judged
// runs. Plays the model from the test's table and returns the candidate's own outputs, followed by
// the size of every batch; a call that breaks the rules throws.
#include <functional>
#include <stdexcept>
#include <string>
#include <vector>

class DecodeLoopCheck {
public:
    std::vector<std::vector<int>> serve(std::vector<std::vector<int>>& follow,
                                        std::vector<std::vector<int>>& prompts,
                                        std::vector<int>& limits, int slots, int stopToken,
                                        std::vector<std::vector<int>>& stopSequences) {
        std::vector<int> sizes;
        std::string broken;
        const int tokens = static_cast<int>(follow.size());
        std::function<std::vector<int>(const std::vector<std::vector<int>>&)> nextTokens =
            [&](const std::vector<std::vector<int>>& batch) {
                if (broken.empty() && batch.empty())
                    broken = "nextTokens() was called with an empty batch";
                if (broken.empty() && batch.size() > static_cast<std::size_t>(slots))
                    broken = "nextTokens() was called with " + std::to_string(batch.size()) +
                             " sequences, but there are " + std::to_string(slots) + " slots";
                std::vector<int> next;
                for (const std::vector<int>& sequence : batch) {
                    if (!broken.empty()) break;
                    if (sequence.empty()) {
                        broken = "nextTokens() was called with an empty sequence";
                    } else if (sequence.back() < 0 || sequence.back() >= tokens) {
                        broken = "nextTokens() was called with a token that does not exist";
                    } else {
                        const std::vector<int>& row = follow[sequence.back()];
                        next.push_back(row[sequence.size() % row.size()]);
                    }
                }
                if (!broken.empty()) throw std::runtime_error(broken);
                sizes.push_back(static_cast<int>(batch.size()));
                return next;
            };
        std::vector<std::vector<int>> outputs =
            ::Solution().serve(nextTokens, prompts, limits, slots, stopToken, stopSequences);
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        outputs.push_back(sizes);
        return outputs;
    }
};
