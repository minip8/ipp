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
    constexpr size_t kHeader = 5, kLongest = 1000;
    Parsed out{Status::Ok, 0, {}};
    while (out.used < size) {
        const unsigned char* p = data + out.used;
        const size_t left = size - out.used;
        if (left < kHeader) {
            out.status = Status::Truncated;
            break;
        }
        uint32_t length = 0;
        for (int i = 0; i < 4; ++i) length |= static_cast<uint32_t>(p[1 + i]) << (8 * i);
        if (length > kLongest) {
            out.status = Status::TooLong;
            break;
        }
        if (length > left - kHeader) {
            out.status = Status::Truncated;
            break;
        }
        out.records.push_back({p[0], vector<unsigned char>(p + kHeader, p + kHeader + length)});
        out.used += kHeader + length;
    }
    return out;
}

template <class T>
concept MapLike = requires {
    typename T::key_type;
    typename T::mapped_type;
};

template <class T>
constexpr bool isPair = false;
template <class A, class B>
constexpr bool isPair<pair<A, B>> = true;

template <class T>
string render(const T& value) {
    if constexpr (is_same_v<T, bool>) {
        return value ? "true" : "false";
    } else if constexpr (is_same_v<T, char>) {
        return string("'") + value + "'";
    } else if constexpr (is_integral_v<T>) {
        return to_string(value);
    } else if constexpr (is_same_v<T, string>) {
        return '"' + value + '"';
    } else if constexpr (isPair<T>) {
        return "(" + render(value.first) + ", " + render(value.second) + ")";
    } else {
        string out(1, MapLike<T> ? '{' : '[');
        bool first = true;
        for (const auto& item : value) {
            if (!first) out += ", ";
            first = false;
            if constexpr (MapLike<T>) out += render(item.first) + ": " + render(item.second);
            else out += render(item);
        }
        return out + (MapLike<T> ? '}' : ']');
    }
}
