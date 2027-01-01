#include <bits/stdc++.h>
using namespace std;

class PlantStall {
    static constexpr long long kBigSubtotal = 8000;
    static constexpr size_t kBigCount = 12;
    static constexpr long long kGroup = 4;

    struct Plant {
        long long price;
        bool offer;
    };
    unordered_map<string, Plant> plants_;
    long long percent_;

public:
    PlantStall(vector<string>& plants, vector<int>& prices, vector<bool>& offer, int percent) : percent_(percent) {
        for (size_t i = 0; i < plants.size(); i++) plants_[plants[i]] = {prices[i], offer[i]};
    }

    vector<long long> quote(vector<string>& cart) {
        unordered_map<string, long long> pots;
        for (auto& name : cart) pots[name]++;
        long long full = 0, free = 0;
        for (auto& [name, count] : pots) {
            auto it = plants_.find(name);
            if (it == plants_.end()) return {};
            full += count * it->second.price;
            if (it->second.offer) free += count / kGroup * it->second.price;
        }
        long long subtotal = full - free;
        bool big = subtotal > kBigSubtotal || cart.size() > kBigCount;
        long long discount = (subtotal * percent_ * (big ? 2 : 1) + 50) / 100;
        return {full, free, discount, subtotal - discount};
    }
};
