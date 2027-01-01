#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<vector<int>>> applyFilters(vector<vector<vector<int>>>& image,
                                             vector<vector<vector<vector<int>>>>& filters, int stride, int padding) {
        const int C = image.size(), H = image[0].size(), W = image[0][0].size();
        const int F = filters.size(), R = filters[0][0].size(), S = filters[0][0][0].size();
        const int outH = (H + 2 * padding - R) / stride + 1;
        const int outW = (W + 2 * padding - S) / stride + 1;
        vector out(F, vector(outH, vector<int>(outW)));
        for (int f = 0; f < F; f++)
            for (int a = 0; a < outH; a++)
                for (int b = 0; b < outW; b++) {
                    // The image cell under the filter's top left corner; negative inside the padding.
                    const int top = a * stride - padding, left = b * stride - padding;
                    int sum = 0;
                    for (int c = 0; c < C; c++)
                        for (int i = max(0, -top); i < min(R, H - top); i++)
                            for (int j = max(0, -left); j < min(S, W - left); j++)
                                sum += filters[f][c][i][j] * image[c][top + i][left + j];
                    out[f][a][b] = sum;
                }
        return out;
    }
};
