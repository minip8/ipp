#include <bits/stdc++.h>
using namespace std;

class TokenStore {
    struct Chat {
        int length = 0;
        vector<int> table;  // logical page -> physical page
    };
    int pageSize, width;
    vector<int> keys, values;
    deque<int> freePages;
    unordered_map<int, Chat> chats;

public:
    TokenStore(int pages, int pageSize, int width)
        : pageSize(pageSize), width(width), keys(pages * pageSize * width), values(keys.size()), freePages(pages) {
        iota(freePages.begin(), freePages.end(), 0);
    }

    bool append(int chat, vector<int>& key, vector<int>& value) {
        auto it = chats.find(chat);
        int length = it == chats.end() ? 0 : it->second.length;
        if (length % pageSize == 0 && freePages.empty()) return false;
        Chat& c = chats[chat];
        if (length % pageSize == 0) {
            c.table.push_back(freePages.front());
            freePages.pop_front();
        }
        int at = (c.table.back() * pageSize + length % pageSize) * width;
        copy(key.begin(), key.end(), keys.begin() + at);
        copy(value.begin(), value.end(), values.begin() + at);
        c.length++;
        return true;
    }

    vector<vector<int>> spans(int chat, int begin, int end) {
        vector<vector<int>> out;
        if (begin == end) return out;
        auto& table = chats.at(chat).table;
        for (int i = begin; i < end;) {
            int offset = i % pageSize, count = min(pageSize - offset, end - i);
            out.push_back({table[i / pageSize], offset, count});
            i += count;
        }
        return out;
    }

    vector<vector<int>> read(int chat, int begin, int end) {
        vector<vector<int>> out(2);
        for (auto& list : out) list.reserve((end - begin) * width);
        for (auto& s : spans(chat, begin, end)) {
            int from = (s[0] * pageSize + s[1]) * width, to = from + s[2] * width;
            out[0].insert(out[0].end(), keys.begin() + from, keys.begin() + to);
            out[1].insert(out[1].end(), values.begin() + from, values.begin() + to);
        }
        return out;
    }

    int release(int chat) {
        auto it = chats.find(chat);
        if (it == chats.end()) return 0;
        auto& table = it->second.table;
        int count = table.size();
        freePages.insert(freePages.end(), table.begin(), table.end());
        chats.erase(it);
        return count;
    }
};
