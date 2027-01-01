#include <bits/stdc++.h>
using namespace std;

class Reader {
    function<string()> fetch;
    size_t size;
    string chunk;
    size_t at = 0;  // the first unread character of chunk
    bool finished = false;

public:
    Reader(function<string()> fetch, int size) : fetch(std::move(fetch)), size(size) {}

    string read(int n) {
        string result;
        while (n > 0) {
            if (at == chunk.size()) {
                if (finished) break;
                chunk = fetch();
                at = 0;
                finished = chunk.size() < size;
            }
            size_t take = min<size_t>(n, chunk.size() - at);
            result.append(chunk, at, take);
            at += take;
            n -= (int)take;
        }
        return result;
    }
};
