#include <bits/stdc++.h>
using namespace std;

class Solution {
    // Gauss-Jordan in place. A positive definite matrix needs no row swaps.
    static void invert(vector<vector<double>>& a) {
        const size_t p = a.size();
        for (size_t c = 0; c < p; c++) {
            const double pivot = 1 / a[c][c];
            a[c][c] = 1;
            for (double& x : a[c]) x *= pivot;
            for (size_t r = 0; r < p; r++) {
                if (r == c) continue;
                const double f = a[r][c];
                a[r][c] = 0;
                for (size_t k = 0; k < p; k++) a[r][k] -= f * a[c][k];
            }
        }
    }

public:
    vector<vector<double>> predict(vector<vector<int>>& log, vector<int>& now) {
        const size_t p = now.size();
        const long long n = static_cast<long long>(log.size());
        vector<long long> sums(p, 0);
        vector<vector<long long>> products(p, vector<long long>(p, 0));
        for (auto& row : log)
            for (size_t i = 0; i < p; i++) {
                sums[i] += row[i];
                for (size_t j = 0; j < p; j++) products[i][j] += row[i] * row[j];
            }
        // Products of the centred columns. Whole numbers until the division, so nothing is lost before it.
        vector<vector<double>> inv(p, vector<double>(p));
        for (size_t i = 0; i < p; i++)
            for (size_t j = 0; j < p; j++)
                inv[i][j] = static_cast<double>(n * products[i][j] - sums[i] * sums[j]) / static_cast<double>(n);
        invert(inv);
        vector<vector<double>> out;
        for (size_t j = 0; j < p; j++) {
            // The weight of gauge k is -inv[j][k] / inv[j][j], and the error is 1 / inv[j][j].
            double sum = 0;
            for (size_t k = 0; k < p; k++)
                sum += inv[j][k] * (now[k] - static_cast<double>(sums[k]) / static_cast<double>(n));
            out.push_back({now[j] - sum / inv[j][j], 1 / inv[j][j]});
        }
        return out;
    }
};
