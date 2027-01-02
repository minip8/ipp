#include <bits/stdc++.h>
using namespace std;

class SaunaStove {
    enum State { kOff, kHeating, kFault };

    int firstBit_, width_;
    vector<vector<int>> table_;
    int coldBelow_, hotAbove_, steady_;
    State state_ = kOff;
    State wanted_ = kOff;  // where the last count_ frames want to go
    int count_ = 0;
    int temperature_ = 0;

    int reading(const vector<int>& bytes) const {
        uint64_t word = 0;
        for (int i = 0; i < 8; ++i) word |= static_cast<uint64_t>(bytes[i]) << (8 * i);
        const int field = static_cast<int>((word >> firstBit_) & ((1u << width_) - 1));
        return field >> (width_ - 1) ? field - (1 << width_) : field;
    }

    int convert(int r) const {
        if (r <= table_.front()[0]) return table_.front()[1];
        if (r >= table_.back()[0]) return table_.back()[1];
        const auto right = upper_bound(table_.begin(), table_.end(), r, [](int x, const vector<int>& p) { return x < p[0]; });
        const vector<int>&b = *right, &a = *prev(right);
        const long long up = static_cast<long long>(b[1] - a[1]) * (r - a[0]), across = b[0] - a[0];
        long long q = up / across;
        if (up % across < 0) --q;  // division cuts towards zero
        return static_cast<int>(a[1] + q);
    }

    State wish(bool broken) const {
        if (state_ == kFault) return broken ? kFault : kOff;
        if (broken) return kFault;
        if (state_ == kOff) return temperature_ < coldBelow_ ? kHeating : kOff;
        return temperature_ > hotAbove_ ? kOff : kHeating;
    }

public:
    SaunaStove(int firstBit, int width, vector<vector<int>>& table, int coldBelow, int hotAbove, int steady)
        : firstBit_(firstBit), width_(width), table_(table), coldBelow_(coldBelow), hotAbove_(hotAbove), steady_(steady) {}

    vector<int> frame(vector<int>& bytes) {
        const int r = reading(bytes);
        const bool broken = r == -(1 << (width_ - 1));
        if (!broken) temperature_ = convert(r);

        const State next = wish(broken);
        count_ = next == state_ ? 0 : next == wanted_ ? count_ + 1 : 1;
        wanted_ = next;
        if (count_ == steady_) {
            state_ = next;
            count_ = 0;
        }
        return {temperature_, state_};
    }
};
