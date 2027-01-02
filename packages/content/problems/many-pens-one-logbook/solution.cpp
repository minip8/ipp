#include <bits/stdc++.h>
using namespace std;

struct Disk {
    virtual ~Disk() = default;
    virtual void append(const string& bytes) = 0;
    virtual void sync() = 0;
};

uint32_t checksum(string_view bytes) {
    uint32_t h = 2166136261u;
    for (unsigned char c : bytes) h = (h ^ c) * 16777619u;
    return h;
}

class LogWriter {
    Disk& disk;
    mutex m;
    condition_variable synced;
    string waiting;  // framed records that no one has appended yet
    long long queued = 0, durable = 0;
    bool writing = false;  // some thread is using the disk

    static void putNumber(string& out, uint32_t v) {
        for (int shift = 0; shift < 32; shift += 8) out += static_cast<char>(v >> shift & 255);
    }

    static uint32_t getNumber(const string& in, size_t at) {
        uint32_t v = 0;
        for (size_t i = 0; i < 4; ++i) v |= static_cast<uint32_t>(static_cast<unsigned char>(in[at + i])) << 8 * i;
        return v;
    }

public:
    explicit LogWriter(Disk& disk) : disk(disk) {}

    void push(const string& record) {
        // length, then record, then a checksum of both
        string frame;
        putNumber(frame, static_cast<uint32_t>(record.size()));
        frame += record;
        putNumber(frame, checksum(frame));

        unique_lock<mutex> lock(m);
        waiting += frame;
        const long long mine = ++queued;
        while (durable < mine) {
            if (writing) {
                synced.wait(lock);
                continue;
            }
            writing = true;
            string batch;
            swap(batch, waiting);
            const long long last = queued;
            lock.unlock();
            disk.append(batch);
            disk.sync();
            lock.lock();
            durable = last;
            writing = false;
            synced.notify_all();
        }
    }

    static vector<string> recover(const string& file) {
        vector<string> records;
        size_t at = 0;
        while (file.size() - at >= 8) {
            const size_t length = getNumber(file, at);
            if (length > file.size() - at - 8) break;
            if (getNumber(file, at + 4 + length) != checksum(string_view(file).substr(at, 4 + length))) break;
            records.push_back(file.substr(at + 4, length));
            at += length + 8;
        }
        return records;
    }
};
