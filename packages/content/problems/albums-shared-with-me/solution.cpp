#include <bits/stdc++.h>
using namespace std;

class PhotoAlbums {
    vector<int> parent;
    unordered_map<string, set<int>> shared;  // person -> albums, also those inside other shared ones

public:
    PhotoAlbums(vector<int>& parent) : parent(parent) {}

    void share(string person, int album) { shared[person].insert(album); }

    void unshare(string person, int album) { shared[person].erase(album); }

    bool move(int album, int into) {
        for (int above = into; above != -1; above = parent[above])
            if (above == album) return false;
        parent[album] = into;
        return true;
    }

    vector<int> sources(string person) {
        const set<int>& mine = shared[person];
        vector<signed char> covered(parent.size(), -1);  // this album or one above it is shared; -1: unknown
        for (int album : mine) covered[album] = 1;
        vector<int> answer, path;
        for (int album : mine) {
            path.clear();
            int above = parent[album];
            for (; above != -1 && covered[above] == -1; above = parent[above]) path.push_back(above);
            signed char result = above == -1 ? 0 : covered[above];
            for (int passed : path) covered[passed] = result;
            if (!result) answer.push_back(album);
        }
        return answer;
    }
};
