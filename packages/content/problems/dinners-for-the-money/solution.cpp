#include <bits/stdc++.h>
using namespace std;

class DinnerList {
    vector<int> prices;
    vector<vector<pair<int, int>>> uses;  // ingredient -> (dinner, portions)
    vector<int> totals;                   // by dinner
    vector<int> ordered;                  // the same totals, sorted

public:
    DinnerList(vector<int>& prices, vector<vector<int>>& dinners)
        : prices(prices), uses(prices.size()), totals(dinners.size()) {
        for (int d = 0; d < (int)dinners.size(); d++) {
            for (int ingredient : dinners[d]) {
                totals[d] += prices[ingredient];
                auto& list = uses[ingredient];
                if (!list.empty() && list.back().first == d) list.back().second++;
                else list.push_back({d, 1});
            }
        }
        ordered = totals;
        sort(ordered.begin(), ordered.end());
    }

    void setPrice(int ingredient, int price) {
        int change = price - prices[ingredient];
        prices[ingredient] = price;
        for (auto [dinner, portions] : uses[ingredient]) {
            ordered.erase(lower_bound(ordered.begin(), ordered.end(), totals[dinner]));
            totals[dinner] += change * portions;
            ordered.insert(upper_bound(ordered.begin(), ordered.end(), totals[dinner]), totals[dinner]);
        }
    }

    int countWithin(int budget) {
        return upper_bound(ordered.begin(), ordered.end(), budget) - ordered.begin();
    }
};
