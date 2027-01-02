#include <bits/stdc++.h>
using namespace std;

// The tests pass their own Disk. Leave this as it is.
struct Disk {
    virtual ~Disk() = default;
    virtual void append(const string& bytes) = 0;  // one thread at a time
    virtual void sync() = 0;                       // slow; covers what was appended before the call
};

// A 32-bit checksum (FNV-1a) that you can use.
uint32_t checksum(string_view bytes) {
    uint32_t h = 2166136261u;
    for (unsigned char c : bytes) h = (h ^ c) * 16777619u;
    return h;
}

class LogWriter {
public:
    explicit LogWriter(Disk& disk) {
    }

    // Adds the record; returns when it is durable. Any thread may call it.
    void push(const string& record) {
    }

    // The whole records at the start of the file, in order.
    static vector<string> recover(const string& file) {
        return {};
    }
};
