#include <bits/stdc++.h>
using namespace std;

class ColumnCodec {
    using u64 = unsigned long long;
    static constexpr int kLongRun = 8, kBlock = 64;

    u64 value = 0, count = 0;  // the current run
    vector<u64> pending;       // the current packed block

    static void write(u64 word, vector<string>& out) {
        char text[17];
        snprintf(text, sizeof text, "%016llx", word);
        out.push_back(text);
    }

    void closeBlock(vector<string>& out) {
        if (pending.empty()) return;
        u64 largest = *max_element(pending.begin(), pending.end());
        int width = 1;
        while (largest >> width) width++;
        write((u64)pending.size() << 32 | width, out);
        u64 word = 0;
        int filled = 0;
        for (u64 v : pending) {
            word |= v << filled;
            filled += width;
            if (filled >= 64) {
                write(word, out);
                filled -= 64;
                word = filled ? v >> (width - filled) : 0;
            }
        }
        if (filled) write(word, out);
        pending.clear();
    }

    void endRun(vector<string>& out) {
        if (count >= kLongRun) {
            closeBlock(out);
            write(1ULL << 63 | count << 32 | value, out);
        } else {
            for (; count > 0; count--) {
                pending.push_back(value);
                if (pending.size() == kBlock) closeBlock(out);
            }
        }
        count = 0;
    }

public:
    ColumnCodec() {}

    vector<string> push(vector<long long>& values) {
        vector<string> out;
        for (long long v : values) {
            if (count && (u64)v != value) endRun(out);
            value = v;
            count++;
        }
        return out;
    }

    vector<string> finish() {
        vector<string> out;
        endRun(out);
        closeBlock(out);
        return out;
    }

    vector<long long> decode(vector<string>& words) {
        vector<long long> out;
        for (size_t at = 0; at < words.size();) {
            u64 head = stoull(words[at++], nullptr, 16);
            u64 n = head >> 32 & 0x7fffffff, low = head & 0xffffffff;
            if (head >> 63) {
                out.insert(out.end(), n, low);
                continue;
            }
            u64 word = 0, mask = (1ULL << low) - 1;
            int left = 0;  // unread bits of word
            for (u64 i = 0; i < n; i++) {
                u64 v = word;
                int have = left;
                if (have < (int)low) {
                    word = stoull(words[at++], nullptr, 16);
                    v |= word << have;
                    word >>= low - have;
                    left = 64 - (low - have);
                } else {
                    word >>= low;
                    left -= low;
                }
                out.push_back(v & mask);
            }
        }
        return out;
    }
};
