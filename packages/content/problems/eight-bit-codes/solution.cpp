#include <bits/stdc++.h>
using namespace std;

class Quantizer {
    struct Channel { long long span, unit, zero; };  // the scale is span / unit
    vector<Channel> channels;

    // a / b to the nearest whole number, halves to the even one; b > 0.
    static long long roundDiv(long long a, long long b) {
        long long q = a / b, r = a % b;
        if (r < 0) { r += b; q--; }
        if (2 * r > b || (2 * r == b && q % 2 != 0)) q++;
        return q;
    }

public:
    Quantizer(vector<vector<int>>& observed) {
        for (auto& samples : observed) {
            long long lo = 0, hi = 0;
            for (long long v : samples) {
                lo = min(lo, v);
                hi = max(hi, v);
            }
            if (lo == hi) channels.push_back({1, 1, 0});
            else channels.push_back({hi - lo, 255, roundDiv(-255 * lo, hi - lo) - 128});
        }
    }

    vector<int> zeroPoints() {
        vector<int> out;
        for (auto& c : channels) out.push_back((int)c.zero);
        return out;
    }

    vector<int> quantize(int channel, vector<int>& values) {
        auto [span, unit, zero] = channels[channel];
        vector<int> out;
        for (long long v : values) out.push_back((int)clamp(roundDiv(v * unit, span) + zero, -128LL, 127LL));
        return out;
    }

    vector<int> dequantize(int channel, vector<int>& codes) {
        auto [span, unit, zero] = channels[channel];
        vector<int> out;
        for (int q : codes) out.push_back((int)roundDiv((q - zero) * span, unit));
        return out;
    }
};
