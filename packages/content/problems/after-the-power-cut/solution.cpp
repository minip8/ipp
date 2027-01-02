#include <bits/stdc++.h>
using namespace std;

struct Disk {
    virtual ~Disk() = default;
    virtual string read(const string& name) = 0;
    virtual void append(const string& name, const string& bytes) = 0;
    virtual void sync(const string& name) = 0;
    virtual void rename(const string& oldName, const string& newName) = 0;
    virtual void remove(const string& name) = 0;
};

class Store {
    static constexpr size_t kHeader = 9;  // kind, length of the key, length of the value
    Disk& disk;
    unordered_map<string, string> data;
    size_t live = 0;     // bytes that the records of the present values take
    size_t logSize = 0;  // bytes in the log

    static string record(char kind, const string& key, const string& value) {
        string r(1, kind);
        for (size_t n : {key.size(), value.size()})
            for (int shift = 0; shift < 32; shift += 8) r += static_cast<char>(n >> shift & 255);
        return r + key + value;
    }

    static size_t number(const string& log, size_t at) {
        size_t n = 0;
        for (size_t i = 0; i < 4; ++i) n |= static_cast<size_t>(static_cast<unsigned char>(log[at + i])) << 8 * i;
        return n;
    }

    void change(char kind, const string& key, const string& value) {
        auto old = data.find(key);
        if (old != data.end()) {
            live -= kHeader + key.size() + old->second.size();
            data.erase(old);
        }
        if (kind == 'P') {
            live += kHeader + key.size() + value.size();
            data[key] = value;
        }
    }

    void write(char kind, const string& key, const string& value) {
        const string r = record(kind, key, value);
        disk.append("log", r);
        disk.sync("log");
        logSize += r.size();
        change(kind, key, value);
        if (logSize > 2 * live + 1000) compact();
    }

    void compact() {
        string all;
        for (const auto& [key, value] : data) all += record('P', key, value);
        disk.remove("new");  // may be left from a power cut
        disk.append("new", all);
        disk.sync("new");
        disk.rename("new", "log");
        logSize = all.size();
    }

public:
    explicit Store(Disk& disk) : disk(disk) {
        const string log = disk.read("log");
        size_t at = 0;
        while (log.size() - at >= kHeader) {
            const size_t k = number(log, at + 1), v = number(log, at + 5);
            if (log.size() - at - kHeader < k + v) break;
            change(log[at], log.substr(at + kHeader, k), log.substr(at + kHeader + k, v));
            at += kHeader + k + v;
        }
        logSize = at;
        if (at < log.size()) compact();  // nothing may be appended behind a torn record
    }

    void put(const string& key, const string& value) { write('P', key, value); }

    void erase(const string& key) {
        if (data.count(key)) write('E', key, "");
    }

    string get(const string& key) {
        auto it = data.find(key);
        return it == data.end() ? "" : it->second;
    }
};
