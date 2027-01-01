#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> countDrinks(vector<string>& menu, vector<string>& orders) {
        unordered_map<string, int> place;
        for (int i = 0; i < (int)menu.size(); i++) place[menu[i]] = i;
        vector<int> counts(menu.size()), drinks;  // drinks[i]: place on the menu of order i + 1
        drinks.reserve(orders.size());
        for (const string& order : orders) {
            int drink = order[0] == '=' ? drinks[stoi(order.substr(1)) - 1] : place[order];
            drinks.push_back(drink);
            counts[drink]++;
        }
        return counts;
    }
};
