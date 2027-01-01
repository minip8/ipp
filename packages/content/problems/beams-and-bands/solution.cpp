#include <bits/stdc++.h>
using namespace std;

class Solution {
    using Vec = array<long long, 3>;

    static Vec from(const vector<int>& a, const vector<int>& b) {
        return {b[0] - a[0], b[1] - a[1], b[2] - a[2]};
    }
    static long long dot(const Vec& a, const Vec& b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

    // -1, 0 or 1: the angle between a and b is larger than, equal to or smaller than the one below
    // 90 degrees whose squared cosine is p / q.
    static int closer(const Vec& a, const Vec& b, int p, int q) {
        long long d = dot(a, b);
        if (d <= 0) return -1;
        long long left = q * (d * d), right = p * (dot(a, a) * dot(b, b));
        return (left > right) - (left < right);
    }

    static bool usable(const vector<int>& station, const vector<int>& relay, const vector<vector<int>>& others) {
        Vec up = {station[0], station[1], station[2]}, beam = from(station, relay);
        if (closer(up, beam, 1, 2) < 0) return false;
        return none_of(others.begin(), others.end(),
                       [&](auto& o) { return closer(beam, from(station, o), 3, 4) > 0; });
    }

public:
    vector<vector<int>> planBeams(vector<vector<int>>& stations, vector<vector<int>>& relays,
                                  vector<vector<int>>& others, int most) {
        const int n = stations.size(), m = relays.size(), BANDS = 4;
        vector<vector<int>> choices(n);
        for (int s = 0; s < n; s++)
            for (int r = 0; r < m; r++)
                if (usable(stations[s], relays[r], others)) choices[s].push_back(r);

        vector<int> order(n);
        iota(order.begin(), order.end(), 0);
        stable_sort(order.begin(), order.end(),
                    [&](int a, int b) { return choices[a].size() < choices[b].size(); });

        vector<vector<pair<Vec, int>>> served(m);  // per relay: direction and band of its stations
        vector<vector<int>> plan(n, {-1, -1});
        for (int s : order) {
            int best = -1, bestBand = -1;
            for (int r : choices[s]) {
                int load = served[r].size();
                if (load >= most || (best >= 0 && load >= (int)served[best].size())) continue;
                Vec beam = from(relays[r], stations[s]);
                array<bool, BANDS> taken{};
                for (auto& [other, band] : served[r])
                    if (closer(beam, other, 97, 100) > 0) taken[band] = true;
                int band = find(taken.begin(), taken.end(), false) - taken.begin();
                if (band < BANDS) best = r, bestBand = band;
            }
            if (best < 0) continue;
            served[best].push_back({from(relays[best], stations[s]), bestBand});
            plan[s] = {best, bestBand};
        }
        return plan;
    }
};
