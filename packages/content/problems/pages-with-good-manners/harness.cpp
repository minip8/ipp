// interview++ test harness for "pages-with-good-manners". Appended after the candidate's code in judged runs.
// Plays the server with a simulated clock and returns the candidate's rows with the times of its requests.
#include <algorithm>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

class NurseryCheck {
    class Server : public ::Source {
        int took_;
        const std::vector<std::vector<std::string>>& pages_;
        std::vector<std::vector<int>> left_;
        long long now_ = 0;

        static ::Delivery delivery(const std::string& text) {
            std::istringstream in(text);
            ::Delivery d{};
            in >> d.time >> d.id;
            for (std::string item; in >> item;) {
                const auto colon = item.find(':');
                d.items.emplace_back(item.substr(0, colon), std::stoi(item.substr(colon + 1)));
            }
            return d;
        }

    public:
        std::vector<std::string> log;

        Server(int took, const std::vector<std::vector<std::string>>& pages, const std::vector<std::vector<int>>& trouble)
            : took_(took), pages_(pages), left_(trouble) {}
        long long now() override { return now_; }
        void sleep(long long ms) override {
            if (ms < 0) throw std::runtime_error("sleep() needs at least 0 ms");
            now_ += ms;
        }
        ::Reply get(int page) override {
            if (log.size() >= 2000) throw std::runtime_error("get() was called more than 2000 times");
            log.push_back(std::to_string(page) + " at " + std::to_string(now_));
            now_ += took_;
            const auto failure = std::find_if(left_.begin(), left_.end(), [&](const auto& t) { return t[0] == page; });
            if (failure != left_.end()) {
                const ::Reply reply{(*failure)[1], (*failure)[2], {}, false};
                left_.erase(failure);
                return reply;
            }
            if (page < 1 || page > static_cast<int>(pages_.size())) return {404, 0, {}, false};
            ::Reply reply{200, 0, {}, page == static_cast<int>(pages_.size())};
            for (const std::string& text : pages_[static_cast<std::size_t>(page - 1)])
                reply.deliveries.push_back(delivery(text));
            return reply;
        }
    };

public:
    std::vector<std::vector<std::string>> fetchRows(int perSecond, int took, std::vector<std::vector<std::string>>& pages,
                                                    std::vector<std::vector<int>>& trouble) {
        Server server(took, pages, trouble);
        const std::vector<std::string> rows = ::Solution().fetchRows(perSecond, server);
        server.log.push_back("end at " + std::to_string(server.now()));
        return {rows, server.log};
    }
};
