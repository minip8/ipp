#include <bits/stdc++.h>
using namespace std;

class FileStore {
    struct Copy {
        string data;
        long long checksum = -1;  // -1: not known
        int paths = 0;
    };
    using CopyPtr = shared_ptr<Copy>;

    struct SameLength {
        CopyPtr unknown;  // only the first copy of a length can be without a checksum
        unordered_map<long long, vector<CopyPtr>> known;
        bool empty() const { return !unknown && known.empty(); }
    };

    unordered_map<string, CopyPtr> files;
    unordered_map<size_t, SameLength> byLength;
    int count = 0;

    static long long checksumOf(const string& data) {
        long long h = 0;
        for (unsigned char c : data) h = (h * 31 + c) % 1000000007;
        return h;
    }

    void deleteCopy(const CopyPtr& copy) {
        count--;
        auto group = byLength.find(copy->data.size());
        if (copy->checksum < 0) {
            group->second.unknown.reset();
        } else {
            auto it = group->second.known.find(copy->checksum);
            vector<CopyPtr>& same = it->second;
            same.erase(find(same.begin(), same.end(), copy));
            if (same.empty()) group->second.known.erase(it);
        }
        if (group->second.empty()) byLength.erase(group);
    }

public:
    FileStore() {}

    int write(string path, string data) {
        remove(path);
        SameLength& group = byLength[data.size()];
        int computed = 0;
        long long checksum = -1;
        CopyPtr copy;
        if (!group.empty()) {
            if (group.unknown) {
                group.unknown->checksum = checksumOf(group.unknown->data);
                group.known[group.unknown->checksum].push_back(group.unknown);
                group.unknown.reset();
                computed++;
            }
            checksum = checksumOf(data);
            computed++;
            auto it = group.known.find(checksum);
            if (it != group.known.end())
                for (CopyPtr& c : it->second)
                    if (c->data == data) copy = c;
        }
        if (!copy) {
            copy = make_shared<Copy>();
            copy->data = data;
            copy->checksum = checksum;
            count++;
            if (checksum < 0) group.unknown = copy;
            else group.known[checksum].push_back(copy);
        }
        copy->paths++;
        files[path] = copy;
        return computed;
    }

    string read(string path) {
        auto it = files.find(path);
        return it == files.end() ? "" : it->second->data;
    }

    bool remove(string path) {
        auto it = files.find(path);
        if (it == files.end()) return false;
        CopyPtr copy = it->second;
        files.erase(it);
        if (--copy->paths == 0) deleteCopy(copy);
        return true;
    }

    int copies() { return count; }
};
