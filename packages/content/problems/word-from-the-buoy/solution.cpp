#include <bits/stdc++.h>
using namespace std;

class Solution {
    static const size_t HEADER = 8;

public:
    vector<long long> readMessage(vector<int>& bytes) {
        const vector<long long> cutOff(5, 0);
        if (bytes.size() < HEADER) return cutOff;
        size_t end = HEADER + bytes[7];  // where the check byte is
        if (bytes.size() <= end) return cutOff;

        uint32_t time = 0;
        for (int i = 3; i < 7; i++) time = time << 8 | uint32_t(bytes[i]);
        int check = 0;
        for (size_t i = 0; i < end; i++) check ^= bytes[i];

        vector<long long> out{check == bytes[end], bytes[0] << 8 | bytes[1], bytes[2] >> 4, bytes[2] & 15, time};
        out.insert(out.end(), bytes.begin() + HEADER, bytes.begin() + end);
        return out;
    }
};
