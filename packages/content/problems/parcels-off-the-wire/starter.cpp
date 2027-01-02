#include <bits/stdc++.h>
using namespace std;

enum class Status { Ok, Truncated, TooLong };

struct Record {
    int kind;
    vector<unsigned char> payload;
};

struct Parsed {
    Status status;
    size_t used;  // bytes in complete records
    vector<Record> records;
};

Parsed parseRecords(const unsigned char* data, size_t size) {
    return {Status::Ok, 0, {}};
}

template <class T>
string render(const T& value) {
    return "";
}
