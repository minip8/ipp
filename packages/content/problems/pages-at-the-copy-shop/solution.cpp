#include <bits/stdc++.h>
using namespace std;

class CopyShop {
    struct Order {
        int copier, wanted, printed;
        list<int>::iterator place;
    };
    vector<list<int>> lines;  // customers, front first
    unordered_map<int, Order> orders;

    void leave(int customer) {
        auto it = orders.find(customer);
        lines[it->second.copier].erase(it->second.place);
        orders.erase(it);
    }

public:
    CopyShop(int copiers) : lines(copiers) {}

    void join(int copier, int customer, int pages) {
        auto& line = lines[copier];
        orders[customer] = {copier, pages, 0, line.insert(line.end(), customer)};
    }

    bool change(int customer, int pages) {
        auto it = orders.find(customer);
        if (it == orders.end()) return false;
        Order& order = it->second;
        auto& line = lines[order.copier];
        if (pages > order.wanted) line.splice(line.end(), line, order.place);
        order.wanted = pages;
        if (order.printed < pages) return false;
        leave(customer);
        return true;
    }

    vector<int> run(int copier, int pages) {
        vector<int> gone;
        auto& line = lines[copier];
        while (pages > 0 && !line.empty()) {
            int customer = line.front();
            Order& order = orders[customer];
            int step = min(pages, order.wanted - order.printed);
            pages -= step;
            order.printed += step;
            if (order.printed == order.wanted) {
                leave(customer);
                gone.push_back(customer);
            }
        }
        return gone;
    }

    vector<int> runAll() {
        vector<int> gone;
        for (size_t copier = 0; copier < lines.size(); copier++)
            for (int customer : run(copier, 1)) gone.push_back(customer);
        return gone;
    }
};
