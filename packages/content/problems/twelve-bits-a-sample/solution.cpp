#include <bits/stdc++.h>
using namespace std;

class RawFrame {
    int rows, cols, stride;

public:
    RawFrame(int rows, int cols, int align) : rows(rows), cols(cols) {
        int used = (cols * 12 + 7) / 8;
        stride = (used + align - 1) / align * align;
    }

    vector<vector<int>> unpack(vector<int>& buffer) {
        vector<vector<int>> samples(rows, vector<int>(cols));
        for (int r = 0; r < rows; r++) {
            const int* in = buffer.data() + (size_t)r * stride;
            int* out = samples[r].data();
            int c = 0;
            for (; c + 1 < cols; c += 2, in += 3) {
                out[c] = in[0] | (in[1] & 0xF) << 8;
                out[c + 1] = in[1] >> 4 | in[2] << 4;
            }
            if (c < cols) out[c] = in[0] | (in[1] & 0xF) << 8;
        }
        return samples;
    }

    vector<int> pack(vector<vector<int>>& samples) {
        vector<int> buffer((size_t)rows * stride);
        for (int r = 0; r < rows; r++) {
            int* out = buffer.data() + (size_t)r * stride;
            const int* in = samples[r].data();
            int c = 0;
            for (; c + 1 < cols; c += 2, out += 3) {
                out[0] = in[c] & 0xFF;
                out[1] = in[c] >> 8 | (in[c + 1] & 0xF) << 4;
                out[2] = in[c + 1] >> 4;
            }
            if (c < cols) {
                out[0] = in[c] & 0xFF;
                out[1] = in[c] >> 8;
            }
        }
        return buffer;
    }
};
