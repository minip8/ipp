// interview++ test harness for "amend-without-cancelling". Appended after the candidate's code in judged runs.
// Owns the wire between the candidate's clients and server, and returns what goes over it and what both sides hold.
#include <cstddef>
#include <deque>
#include <string>
#include <utility>
#include <vector>

class DeskCheck {
    ::Server server_;
    std::vector<std::string> wire_;
    std::deque<::Client> clients_;

    ::Client& at(int client) { return clients_.at(static_cast<std::size_t>(client)); }

public:
    explicit DeskCheck(std::vector<std::string>& names) {
        for (const auto& name : names)
            clients_.emplace_back(name, [this](const std::string& text) {
                std::string reply = server_.handle(text);
                wire_.push_back(text + " -> " + reply);
                return reply;
            });
    }
    DeskCheck(const DeskCheck&) = delete;
    DeskCheck& operator=(const DeskCheck&) = delete;

    int add(int client, std::string symbol, std::string side, int price, int quantity) {
        return at(client).add(symbol, side, price, quantity);
    }
    bool cancel(int client, int orderId) { return at(client).cancel(orderId); }
    bool modify(int client, int orderId, int price, int quantity) {
        return at(client).modify(orderId, price, quantity);
    }
    std::string raw(std::string text) { return server_.handle(text); }
    void halt(std::string symbol) { server_.halt(symbol); }
    std::vector<std::string> traffic() { return std::exchange(wire_, {}); }
    std::vector<std::string> book(std::string symbol, std::string side) {
        std::vector<std::string> out;
        for (const auto& o : server_.book(symbol, side))
            out.push_back(o.client + " " + std::to_string(o.orderId) + ": " + std::to_string(o.quantity) + " at " +
                          std::to_string(o.price));
        return out;
    }
    int volume(std::string symbol, std::string side, int price) { return server_.volume(symbol, side, price); }
    std::vector<std::string> open(int client) {
        std::vector<std::string> out;
        for (const auto& [id, m] : at(client).open)
            out.push_back(std::to_string(id) + ": " + m.side + " " + std::to_string(m.quantity) + " " + m.symbol +
                          " at " + std::to_string(m.price));
        return out;
    }
};
