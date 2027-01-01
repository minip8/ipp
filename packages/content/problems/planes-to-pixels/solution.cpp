#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> toPixels(vector<int>& data, int n, int c, int h, int w) {
        int pixels = h * w;
        vector<int> out(data.size());
        size_t to = 0;
        for (int image = 0; image < n; image++) {
            const int* from = data.data() + image * c * pixels;
            for (int pixel = 0; pixel < pixels; pixel++)
                for (int channel = 0; channel < c; channel++)
                    out[to++] = from[channel * pixels + pixel];
        }
        return out;
    }
};
