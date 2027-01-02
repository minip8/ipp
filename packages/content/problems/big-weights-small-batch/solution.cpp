#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    void multiply(const uint32_t* a, const uint32_t* b, uint32_t* c, int rows, int inner, int cols) {
        fill(c, c + static_cast<size_t>(rows) * cols, 0u);
        for (int i = 0; i < rows; i++) {
            uint32_t* out = c + static_cast<size_t>(i) * cols;
            for (int k = 0; k < inner; k++) {
                const uint32_t factor = a[static_cast<size_t>(i) * inner + k];
                const uint32_t* row = b + static_cast<size_t>(k) * cols;
                for (int j = 0; j < cols; j++) out[j] += factor * row[j];
            }
        }
    }
};
