#include <bits/stdc++.h>
using namespace std;

// ---------------------------------------------------------------- messages

struct Message {
    char type;
    string client;
    int orderId;
    string symbol = "";
    string side = "";
    int price = 0;
    int quantity = 0;
};

string encode(const Message& m) {
    string text = string(1, m.type) + "|" + m.client + "|" + to_string(m.orderId);
    if (m.type == 'A') {
        text += "|" + m.symbol + "|" + m.side + "|" + to_string(m.price) + "|" + to_string(m.quantity);
    }
    if (m.type == 'M') {
        text += "|" + to_string(m.price) + "|" + to_string(m.quantity);
    }
    return text;
}

vector<string> split(const string& text) {
    vector<string> fields(1);
    for (char c : text) {
        if (c == '|') {
            fields.emplace_back();
        } else {
            fields.back() += c;
        }
    }
    return fields;
}

bool parseInt(const string& text, int& value) {
    auto [end, error] = from_chars(text.data(), text.data() + text.size(), value);
    return error == errc() && end == text.data() + text.size();
}

// The message, or nothing if the text is not a valid one.
optional<Message> decode(const string& text) {
    vector<string> f = split(text);
    if (f[0] == "A" && f.size() == 7) {
        Message m{'A', f[1], 0, f[3], f[4]};
        if (parseInt(f[2], m.orderId) && (m.side == "buy" || m.side == "sell") &&
            parseInt(f[5], m.price) && parseInt(f[6], m.quantity)) {
            return m;
        }
    }
    if (f[0] == "C" && f.size() == 3) {
        Message m{'C', f[1], 0};
        if (parseInt(f[2], m.orderId)) return m;
    }
    if (f[0] == "M" && f.size() == 5) {
        Message m{'M', f[1], 0};
        if (parseInt(f[2], m.orderId) && parseInt(f[3], m.price) && parseInt(f[4], m.quantity)) return m;
    }
    return nullopt;
}

// ------------------------------------------------------------------ server

struct Order {
    string client;
    int orderId;
    string symbol;
    string side;
    int price;
    int quantity;
    int arrival;  // of two orders at one price, the one with the lower number is served first
};

class Server {
    map<pair<string, int>, Order> orders;              // by client and order id
    map<tuple<string, string, int>, int> levelQuantity;  // total quantity by symbol, side and price
    int arrivals = 0;

public:
    // Carries out one request and returns the reply.
    string handle(const string& text) {
        optional<Message> m = decode(text);
        if (!m) return "NO|bad message";
        if (m->type == 'A') return add(*m);
        if (m->type == 'M') return modify(*m);
        return cancel(*m);
    }

    // Drops all orders for the symbol. The clients are not told.
    void halt(const string& symbol) {
        for (auto it = orders.begin(); it != orders.end();) {
            if (it->second.symbol == symbol) {
                changeLevel(it->second, -it->second.quantity);
                it = orders.erase(it);
            } else {
                ++it;
            }
        }
    }

    int volume(const string& symbol, const string& side, int price) const {
        auto it = levelQuantity.find({symbol, side, price});
        return it == levelQuantity.end() ? 0 : it->second;
    }

    // The orders of one side, in the order in which they are served.
    vector<Order> book(const string& symbol, const string& side) const {
        vector<Order> found;
        for (const auto& [key, order] : orders) {
            if (order.symbol == symbol && order.side == side) found.push_back(order);
        }
        sort(found.begin(), found.end(), [&](const Order& a, const Order& b) {
            if (a.price != b.price) return side == "buy" ? a.price > b.price : a.price < b.price;
            return a.arrival < b.arrival;
        });
        return found;
    }

private:
    string add(const Message& m) {
        if (orders.count({m.client, m.orderId})) return "NO|duplicate order";
        if (m.price <= 0) return "NO|bad price";
        if (m.quantity <= 0) return "NO|bad quantity";
        Order order{m.client, m.orderId, m.symbol, m.side, m.price, m.quantity, ++arrivals};
        orders[{m.client, m.orderId}] = order;
        changeLevel(order, order.quantity);
        return "OK";
    }

    string cancel(const Message& m) {
        auto it = orders.find({m.client, m.orderId});
        if (it == orders.end()) return "NO|unknown order";
        changeLevel(it->second, -it->second.quantity);
        orders.erase(it);
        return "OK";
    }

    string modify(const Message& m) {
        auto it = orders.find({m.client, m.orderId});
        if (it == orders.end()) return "NO|unknown order";
        if (m.price <= 0) return "NO|bad price";
        if (m.quantity <= 0) return "NO|bad quantity";
        Order& order = it->second;
        if (m.price != order.price || m.quantity > order.quantity) order.arrival = ++arrivals;
        changeLevel(order, -order.quantity);
        order.price = m.price;
        order.quantity = m.quantity;
        changeLevel(order, order.quantity);
        return "OK";
    }

    void changeLevel(const Order& order, int change) {
        levelQuantity[{order.symbol, order.side, order.price}] += change;
    }
};

// ------------------------------------------------------------------ client

class Client {
    string name;
    function<string(const string&)> send;  // sends a request to the server and returns the reply
    int nextId = 1;

public:
    map<int, Message> open;  // by order id: the order as it is now

    Client(string name, function<string(const string&)> send) : name(name), send(send) {}

    // Returns the new order's id, or 0 if the server refused it.
    int add(const string& symbol, const string& side, int price, int quantity) {
        Message m{'A', name, nextId, symbol, side, price, quantity};
        if (send(encode(m)) != "OK") return 0;
        open[nextId] = m;
        return nextId++;
    }

    bool cancel(int orderId) {
        string reply = send(encode(Message{'C', name, orderId}));
        if (reply == "OK" || reply == "NO|unknown order") open.erase(orderId);
        return reply == "OK";
    }

    bool modify(int orderId, int price, int quantity) {
        string reply = send(encode(Message{'M', name, orderId, "", "", price, quantity}));
        if (reply == "OK") {
            open.at(orderId).price = price;
            open.at(orderId).quantity = quantity;
        }
        if (reply == "NO|unknown order") open.erase(orderId);
        return reply == "OK";
    }
};
