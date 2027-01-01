#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<string>> findTwins(const function<vector<string>(const string&)>& listDir,
                                     const function<long long(const string&)>& sizeOf,
                                     const function<string(const string&, long long)>& readAt) {
        map<long long, vector<string>> bySize;
        vector<string> dirs{"/"};
        while (!dirs.empty()) {
            string folder = dirs.back();
            dirs.pop_back();
            for (const string& name : listDir(folder)) {
                string path = folder + name;
                if (name.back() == '/') {
                    dirs.push_back(path);
                } else if (name.back() != '@') {
                    long long size = sizeOf(path);
                    if (size >= 0) bySize[size].push_back(path);
                }
            }
        }

        // Files in one entry have the same size and the same first `offset` characters.
        struct Group { long long size, offset; vector<string> paths; };
        vector<Group> todo;
        for (auto& [size, paths] : bySize) todo.push_back({size, 0, paths});
        vector<vector<string>> twins;
        while (!todo.empty()) {
            Group g = move(todo.back());
            todo.pop_back();
            if (g.paths.size() < 2) continue;
            if (g.offset >= g.size) {
                sort(g.paths.begin(), g.paths.end());
                twins.push_back(move(g.paths));
                continue;
            }
            unordered_map<string, vector<string>> byBlock;
            for (auto& path : g.paths) byBlock[readAt(path, g.offset)].push_back(path);
            for (auto& [block, same] : byBlock) todo.push_back({g.size, g.offset + 1000, move(same)});
        }
        sort(twins.begin(), twins.end());
        return twins;
    }
};
