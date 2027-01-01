#include <bits/stdc++.h>
using namespace std;

class BookFair {
    struct Buyer {
        int title, limit, copy;
    };
    vector<Buyer> buyers;
    vector<int> prices;  // per copy

    template <class T>
    using MinHeap = priority_queue<T, vector<T>, greater<T>>;

public:
    vector<int> trade(vector<vector<int>>& log) {
        unordered_map<int, MinHeap<pair<int, int>>> unsold;  // title -> (price, copy)
        vector<int> got;
        for (auto& row : log) {
            int title = row[1], amount = row[2];
            auto& heap = unsold[title];
            if (row[0] == 0) {
                heap.push({amount, (int)prices.size()});
                prices.push_back(amount);
                continue;
            }
            int copy = -1;
            if (!heap.empty() && heap.top().first <= amount) {
                copy = heap.top().second;
                heap.pop();
            }
            buyers.push_back({title, amount, copy});
            got.push_back(copy);
        }
        return got;
    }

    vector<vector<int>> repair(vector<int>& bounced) {
        unordered_map<int, MinHeap<int>> returned;  // title -> prices
        vector<vector<int>> rows;
        size_t next = 0;  // in bounced
        for (int i = 0; i < (int)buyers.size(); i++) {
            auto [title, limit, copy] = buyers[i];
            auto& heap = returned[title];
            if (next < bounced.size() && bounced[next] == i) {
                heap.push(prices[copy]);
                next++;
                continue;
            }
            if (heap.empty()) continue;
            int cheapest = heap.top();
            if (copy == -1 ? cheapest > limit : cheapest >= prices[copy]) continue;
            heap.pop();
            if (copy != -1) heap.push(prices[copy]);
            rows.push_back({i, copy == -1 ? cheapest : cheapest - prices[copy]});
        }
        return rows;
    }
};
