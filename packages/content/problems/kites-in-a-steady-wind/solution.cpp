#include <bits/stdc++.h>
using namespace std;

class KiteField {
    struct Kite { int height, moved; };
    struct Level { long long wind; int calmSince, kites; };

    unordered_set<int> ours;
    int limit, rest, clock = 0;
    unordered_map<int, Kite> kites;      // kites in the air
    unordered_map<int, int> layers;      // height -> strength
    unordered_map<int, Level> levels;    // only heights with a kite

    static long long force(int height, int centre, int strength) {
        long long d = height - centre;
        return strength * 10000LL / (10000 + d * d);
    }

    void leave(int kite) {
        auto it = kites.find(kite);
        auto level = levels.find(it->second.height);
        if (--level->second.kites == 0) levels.erase(level);
        kites.erase(it);
    }

public:
    KiteField(vector<int>& ours, int limit, int rest) : ours(ours.begin(), ours.end()), limit(limit), rest(rest) {}

    bool fly(int time, int kite, int height) {
        auto it = kites.find(kite);
        if (time < clock || (it != kites.end() && it->second.height == height)) return false;
        clock = time;
        if (it != kites.end()) leave(kite);
        auto [level, fresh] = levels.try_emplace(height, Level{0, 0, 0});
        if (fresh)
            for (auto& [centre, strength] : layers) level->second.wind += force(height, centre, strength);
        level->second.kites++;
        kites[kite] = {height, time};
        return true;
    }

    bool land(int time, int kite) {
        if (time < clock || !kites.count(kite)) return false;
        clock = time;
        leave(kite);
        return true;
    }

    bool setLayer(int time, int height, int strength) {
        auto it = layers.find(height);
        int old = it == layers.end() ? 0 : it->second;
        if (time < clock || old == strength) return false;
        clock = time;
        if (strength) layers[height] = strength;
        else layers.erase(it);
        for (auto& [h, level] : levels) {
            long long before = level.wind;
            level.wind += force(h, height, strength) - force(h, height, old);
            if (before > limit && level.wind <= limit) level.calmSince = time;
        }
        return true;
    }

    vector<int> inspect(int time) {
        if (time < clock) return {};
        clock = time;
        int best = 0;
        vector<pair<int, int>> steady;  // (-height, kite)
        for (auto& [kite, k] : kites) {
            const Level& level = levels.at(k.height);
            if (level.wind > limit || time - max(k.moved, level.calmSince) < rest) continue;
            if (ours.count(kite)) steady.push_back({-k.height, kite});
            else best = max(best, k.height);
        }
        vector<int> result;
        if (!best) return result;
        sort(steady.begin(), steady.end());
        for (auto& [height, kite] : steady)
            if (-height >= best) result.push_back(kite);
        return result;
    }
};
