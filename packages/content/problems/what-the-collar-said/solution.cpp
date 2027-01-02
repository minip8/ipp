#include <bits/stdc++.h>
using namespace std;

struct BadRecords {};

// Takes fields one after another from data[pos..end-1].
class Reader {
    const vector<int>& data;

public:
    size_t pos, end;

    Reader(const vector<int>& data, size_t pos, size_t end) : data(data), pos(pos), end(end) {}

    int byte() {
        if (pos >= end) throw BadRecords();
        return data[pos++];
    }

    long long readUnsigned(int size) {
        long long value = 0;
        for (int i = 0; i < size; ++i) value = value * 256 + byte();
        return value;
    }

    long long readUnsignedLittle(int size) {
        long long value = 0;
        for (int i = 0; i < size; ++i) value += (long long)byte() << (8 * i);
        return value;
    }

    long long readSigned(int size) {
        long long value = readUnsigned(size);
        if (value >= 1LL << (8 * size - 1)) value -= 1LL << (8 * size);
        return value;
    }

    long long readVarint() {
        unsigned long long value = 0;
        int shift = 0;
        while (true) {
            int b = byte();
            value |= (unsigned long long)(b & 0x7F) << shift;
            shift += 7;
            if (b < 0x80) return (long long)value;
        }
    }

    string readText() {
        int size = byte();
        string text;
        for (int i = 0; i < size; ++i) text += (char)byte();
        return text;
    }

    void align(size_t size) {
        while (pos % size != 0) byte();
    }
};

class CollarFile {
    static constexpr size_t HEADER_SIZE = 8;
    static constexpr size_t CHECKSUM_SIZE = 2;
    static constexpr int WITH_TEMPERATURE = 0x01;
    const vector<int>& data;

public:
    explicit CollarFile(const vector<int>& data) : data(data) {}

    bool headerOk() const {
        if (data.size() < HEADER_SIZE + CHECKSUM_SIZE) return false;
        return data[0] == 0x44 && data[1] == 0x47 && data[2] == 1;
    }

    bool checksumOk() const {
        size_t end = data.size() - CHECKSUM_SIZE;
        int total = 0;
        for (size_t i = 0; i < end; ++i) total = (total + data[i]) % 0x10000;
        return total == data[end] * 256 + data[end + 1];
    }

    vector<string> lines() const {
        int flags = data[3];
        Reader r(data, 4, data.size() - CHECKSUM_SIZE);
        long long collar = r.readUnsigned(2);
        long long count = r.readUnsigned(2);
        string name = r.readText();
        r.align(4);
        long long time = r.readUnsigned(4);
        vector<string> out = {"collar " + to_string(collar) + " " + name};
        for (long long i = 0; i < count; ++i) {
            int kind = r.byte();
            if (kind != 1 && kind != 2) throw BadRecords();
            time += r.readVarint();
            if (kind == 2) {
                out.push_back(to_string(time) + " rest");
                continue;
            }
            long long speed = r.readUnsignedLittle(2);
            long long east = r.readSigned(2);
            long long north = r.readSigned(2);
            string line = to_string(time) + " speed " + to_string(speed) + " moved " + to_string(east) + " " +
                          to_string(north);
            if (flags & WITH_TEMPERATURE) line += " temperature " + to_string(r.readSigned(1));
            out.push_back(line);
        }
        if (r.pos != r.end) throw BadRecords();
        return out;
    }
};

class Solution {
public:
    vector<string> decode(vector<int>& data) {
        CollarFile file(data);
        if (!file.headerOk()) return {"bad header"};
        if (!file.checksumOk()) return {"bad checksum"};
        try {
            return file.lines();
        } catch (const BadRecords&) {
            return {"bad records"};
        }
    }
};
