#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Coin {
        int value = 0;                  // 0: not known yet
        int buyPrice = 0, buy = -1;     // highest purchase, the latest one among equals
        int sellPrice = 0, sell = -1;   // lowest sale, the latest one among equals
    };

public:
    vector<int> worstDeals(vector<vector<int>>& commands) {
        unordered_map<int, Coin> coins;
        vector<int> answers;
        for (int i = 0; i < (int)commands.size(); i++) {
            auto& command = commands[i];
            Coin& coin = coins[command[1]];
            if (command[0] == 1) {
                coin.value = command[2];
            } else if (command[0] == 2) {
                int price = command[2];
                if (command[3] > 0) {
                    if (coin.buy < 0 || price >= coin.buyPrice) coin.buyPrice = price, coin.buy = i;
                } else {
                    if (coin.sell < 0 || price <= coin.sellPrice) coin.sellPrice = price, coin.sell = i;
                }
            } else {
                pair<int, int> worst{0, -1};  // loss, index
                if (coin.value) {
                    if (coin.buy >= 0 && coin.buyPrice > coin.value) worst = {coin.buyPrice - coin.value, coin.buy};
                    if (coin.sell >= 0 && coin.sellPrice < coin.value) worst = max(worst, {coin.value - coin.sellPrice, coin.sell});
                }
                answers.push_back(worst.second);
            }
        }
        return answers;
    }
};
