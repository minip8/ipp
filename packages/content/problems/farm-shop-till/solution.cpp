#include <bits/stdc++.h>
using namespace std;

class ShopTill {
    struct Lot {
        long long left, unitCost;
    };
    struct Stock {
        deque<Lot> lots;  // oldest first
        long long units = 0;
    };
    struct Line {
        string product;
        long long quantity, price;
    };

    unordered_map<string, int> prices;
    unordered_map<string, Stock> stock;
    vector<Line> basket;
    long long earned = 0;

    vector<Line>::iterator findLine(const string& product) {
        return find_if(basket.begin(), basket.end(), [&](const Line& l) { return l.product == product; });
    }

    static string money(long long cents) {
        string rest = to_string(cents % 100);
        return to_string(cents / 100) + (rest.size() < 2 ? ".0" : ".") + rest;
    }

    // Takes units from the oldest lots and returns what the shop paid for them.
    static long long take(Stock& s, long long quantity) {
        long long cost = 0;
        s.units -= quantity;
        while (quantity > 0) {
            Lot& lot = s.lots.front();
            long long n = min(quantity, lot.left);
            cost += n * lot.unitCost;
            quantity -= n;
            lot.left -= n;
            if (lot.left == 0) s.lots.pop_front();
        }
        return cost;
    }

public:
    ShopTill() {}

    void setPrice(string product, int price) { prices[product] = price; }

    void deliver(string product, int quantity, int unitCost) {
        Stock& s = stock[product];
        s.lots.push_back({quantity, unitCost});
        s.units += quantity;
    }

    bool scan(string product, int quantity) {
        auto price = prices.find(product);
        if (price == prices.end()) return false;
        auto line = findLine(product);
        if (line == basket.end()) basket.push_back({product, quantity, price->second});
        else line->quantity += quantity;
        return true;
    }

    bool putBack(string product, int quantity) {
        auto line = findLine(product);
        if (line == basket.end() || line->quantity < quantity) return false;
        line->quantity -= quantity;
        if (line->quantity == 0) basket.erase(line);
        return true;
    }

    vector<string> pay() {
        for (auto& line : basket)
            if (stock[line.product].units < line.quantity) return {};
        if (basket.empty()) return {};
        vector<string> receipt;
        long long total = 0;
        for (auto& line : basket) {
            long long amount = line.quantity * line.price;
            total += amount;
            earned += amount - take(stock[line.product], line.quantity);
            receipt.push_back(to_string(line.quantity) + " x " + line.product + " @ " + money(line.price) + " = " + money(amount));
        }
        receipt.push_back("total " + money(total));
        basket.clear();
        return receipt;
    }

    long long profit() { return earned; }
};
