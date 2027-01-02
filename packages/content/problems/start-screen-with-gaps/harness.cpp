// interview++ test harness for "start-screen-with-gaps". Appended after the candidate's code in judged runs.
// Plays the services with a simulated clock and returns the candidate's screen with the requests it made.
#include <algorithm>
#include <map>
#include <optional>
#include <sstream>
#include <stdexcept>
#include <string>
#include <tuple>
#include <vector>

namespace ipp_screen {
struct Line {
    std::string service;
    int delay = 0, status = 0;
    std::map<std::string, std::string> fields;
    bool used = false;
};
class Services : public ::Net {
    std::vector<Line> lines_;
    std::vector<std::pair<int, ::Reply>> coming_;
    int now_ = 0, calls_ = 0, tickets_ = 0;

    void count() {
        if (++calls_ > 100000) throw std::runtime_error("net was called more than 100000 times");
    }

public:
    std::vector<std::tuple<int, std::string, std::string>> log;

    explicit Services(const std::vector<std::string>& replies) {
        for (const std::string& r : replies) {
            std::istringstream in(r);
            Line line;
            in >> line.service >> line.delay >> line.status;
            for (std::string f; in >> f;) line.fields[f.substr(0, f.find('='))] = f.substr(f.find('=') + 1);
            lines_.push_back(line);
        }
    }
    int now() override { return now_; }
    int send(const std::string& service, const std::string& key) override {
        count();
        if (service != "member" && service != "card" && service != "pool")
            throw std::runtime_error("there is no service '" + service + "'");
        ++tickets_;
        log.emplace_back(now_, service, key);
        for (Line& line : lines_) {
            if (line.used || line.service != service) continue;
            line.used = true;
            coming_.push_back({now_ + line.delay, ::Reply{tickets_, line.status, line.fields}});
            break;
        }
        return tickets_;
    }
    std::optional<::Reply> receive(int until) override {
        count();
        const auto first = std::min_element(coming_.begin(), coming_.end(), [](const auto& a, const auto& b) {
            return std::tie(a.first, a.second.ticket) < std::tie(b.first, b.second.ticket);
        });
        if (first == coming_.end() || first->first > until) {
            now_ = std::max(now_, until);
            return std::nullopt;
        }
        now_ = std::max(now_, first->first);
        const ::Reply reply = first->second;
        coming_.erase(first);
        return reply;
    }
};
}  // namespace ipp_screen

class ScreenCheck {
public:
    std::vector<std::string> startScreen(std::string login, std::vector<std::string>& replies) {
        ipp_screen::Services net(replies);
        const std::map<std::string, std::string> screen = ::Solution().startScreen(login, net);
        std::vector<std::string> out;
        for (const auto& [name, text] : screen) out.push_back(name + "=" + text);
        std::sort(out.begin(), out.end());
        out.push_back("ready at " + std::to_string(net.now()));
        std::sort(net.log.begin(), net.log.end());
        for (const auto& [time, service, key] : net.log)
            out.push_back(service + "(" + key + ") at " + std::to_string(time));
        return out;
    }
};
