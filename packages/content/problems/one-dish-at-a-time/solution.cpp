#include <bits/stdc++.h>
using namespace std;

class MenuScreen {
    map<int, int> menu;               // number given at add -> dish
    unordered_map<int, int> numbers;  // dish -> its number
    int counter = 0;
    int shown = 0;  // number of the dish shown last, which may be gone by now

public:
    void add(int dish) {
        if (numbers.count(dish)) return;
        numbers[dish] = ++counter;
        menu[counter] = dish;
    }

    void remove(int dish) {
        auto it = numbers.find(dish);
        if (it == numbers.end()) return;
        menu.erase(it->second);
        numbers.erase(it);
    }

    int next() {
        if (menu.empty()) return -1;
        auto it = menu.upper_bound(shown);
        if (it == menu.end()) it = menu.begin();
        shown = it->first;
        return it->second;
    }
};
