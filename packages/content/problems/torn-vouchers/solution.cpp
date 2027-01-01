#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long countPairs(vector<string>& pieces, string code) {
        size_t size = code.size();
        vector<long long> starts(size + 1), ends(size + 1);  // by length of the piece
        long long pairs = 0;
        for (const string& piece : pieces) {
            size_t k = piece.size();
            if (k > size) continue;
            bool first = code.compare(0, k, piece) == 0;
            bool last = code.compare(size - k, k, piece) == 0;
            starts[k] += first;
            ends[k] += last;
            if (first && last && 2 * k == size) pairs--;  // it would be paired with itself below
        }
        for (size_t k = 1; k < size; k++) pairs += starts[k] * ends[size - k];
        return pairs;
    }
};
