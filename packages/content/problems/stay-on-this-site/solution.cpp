#include <bits/stdc++.h>
using namespace std;

class Solution {
    static string withoutFragment(const string& address) { return address.substr(0, address.find('#')); }

    static string host(const string& address) {
        size_t from = address.find("://") + 3;
        size_t to = address.find_first_of("/?#", from);
        return address.substr(from, to == string::npos ? string::npos : to - from);
    }

public:
    vector<string> crawl(string start, vector<vector<string>>& pages) {
        unordered_map<string, int> index;
        for (size_t i = 0; i < pages.size(); i++) index[pages[i][0]] = i;

        string home = host(start);
        start = withoutFragment(start);
        unordered_set<string> seen{start};
        queue<string> waiting;
        waiting.push(start);
        vector<string> opened;
        while (!waiting.empty()) {
            string page = waiting.front();
            waiting.pop();
            auto found = index.find(page);
            if (found == index.end()) continue;
            opened.push_back(page);
            auto& row = pages[found->second];
            for (size_t i = 1; i < row.size(); i++) {
                string link = withoutFragment(row[i]);
                if (host(link) == home && seen.insert(link).second) waiting.push(link);
            }
        }
        sort(opened.begin(), opened.end());
        return opened;
    }
};
