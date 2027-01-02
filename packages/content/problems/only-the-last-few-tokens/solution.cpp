#include <bits/stdc++.h>
using namespace std;

class WindowAttention {
    size_t window, heads, kvHeads, width;
    // [key-value head][slot][width], one block. Token number t is in slot t % window.
    vector<int> keys, values;
    size_t count = 0;

public:
    WindowAttention(int window, int heads, int kvHeads, int width)
        : window(window), heads(heads), kvHeads(kvHeads), width(width),
          keys(this->kvHeads * this->window * this->width), values(keys.size()) {}

    vector<vector<long long>> prefill(vector<vector<int>>& q, vector<vector<int>>& k, vector<vector<int>>& v) {
        vector<vector<long long>> out;
        for (size_t i = 0; i < q.size(); i++) out.push_back(step(q[i], k[i], v[i]));
        return out;
    }

    vector<long long> step(vector<int>& q, vector<int>& k, vector<int>& v) {
        const size_t slot = count % window;
        for (size_t g = 0; g < kvHeads; g++) {
            copy_n(k.begin() + g * width, width, keys.begin() + (g * window + slot) * width);
            copy_n(v.begin() + g * width, width, values.begin() + (g * window + slot) * width);
        }
        count++;
        const size_t used = min(count, window);
        vector<long long> out(heads * width, 0);
        for (size_t h = 0; h < heads; h++) {
            const size_t g = h / (heads / kvHeads);
            const int* query = q.data() + h * width;
            const int* key = keys.data() + g * window * width;
            const int* value = values.data() + g * window * width;
            long long* total = out.data() + h * width;
            // The sum does not depend on the order of the tokens, so the slots can be read from 0.
            for (size_t t = 0; t < used; t++, key += width, value += width) {
                const long long weight = inner_product(query, query + width, key, 0LL);
                if (weight <= 0) continue;
                for (size_t i = 0; i < width; i++) total[i] += weight * value[i];
            }
        }
        return out;
    }
};
