// interview++ test harness for "paper-chase-online". Appended after the candidate's code in judged runs.
// Plays the website and returns the candidate's word with the number of requests.
#include <algorithm>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>

class ChaseCheck {
    struct Page {
        std::vector<::Reply> replies;
        std::size_t asked = 0;
    };

public:
    std::vector<std::string> findWord(std::string start, std::vector<std::vector<std::string>>& pages, int hall) {
        std::unordered_map<std::string, Page> site;
        for (const auto& page : pages) {
            auto& replies = site[page[0]].replies;
            for (std::size_t i = 1; i < page.size(); ++i)
                replies.push_back({std::stoi(page[i]), page[i].size() > 4 ? page[i].substr(4) : ""});
        }
        int requests = 0;
        const auto get = [&](const std::string& address) -> ::Reply {
            if (++requests > 1'000'000) throw std::runtime_error("get() was called more than a million times");
            if (const auto it = site.find(address); it != site.end()) {
                Page& page = it->second;
                return page.replies[std::min(page.asked++, page.replies.size() - 1)];
            }
            if (address.rfind("/hall/", 0) == 0 && address.size() <= 12) {
                const int number = std::atoi(address.c_str() + 6);
                if (number >= 1 && number <= hall && address == "/hall/" + std::to_string(number))
                    return {200, number < hall ? "next:/hall/" + std::to_string(number + 1) + ";" : "next:/garden;"};
            }
            return {404, ""};
        };
        const std::string word = ::Solution().findWord(start, get);
        return {word, std::to_string(requests) + " requests"};
    }
};
