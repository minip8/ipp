#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    // Returns the groups of files with identical contents.
    //   listDir(dir)          names in a directory: "name/" is a directory, "name@" a link
    //   sizeOf(path)          size of a file, or -1 if it cannot be opened
    //   readAt(path, offset)  up to 1,000 characters of a file, starting at offset
    vector<vector<string>> findTwins(const function<vector<string>(const string&)>& listDir,
                                     const function<long long(const string&)>& sizeOf,
                                     const function<string(const string&, long long)>& readAt) {
        return {};
    }
};
