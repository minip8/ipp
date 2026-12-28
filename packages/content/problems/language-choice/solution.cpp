#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> rankLanguages(string wishes, vector<string>& supported) {
        unordered_map<string, pair<int, int>> entries;  // target -> (minus thousandths, position)
        stringstream in(wishes);
        int position = 0;
        for (string entry; getline(in, entry, ','); position++) {
            if (entry[0] == ' ') entry.erase(0, 1);
            int weight = 1000;
            size_t semicolon = entry.find(';');
            if (semicolon != string::npos) {
                weight = lround(stod(entry.substr(semicolon + 3)) * 1000);
                entry.resize(semicolon);
            }
            entries[entry] = {-weight, position};
        }

        vector<pair<pair<int, int>, int>> ranked;
        for (int i = 0; i < (int)supported.size(); i++) {
            const string& language = supported[i];
            for (const string& target : {language, language.substr(0, language.find('-')), string("*")}) {
                auto it = entries.find(target);
                if (it == entries.end()) continue;
                ranked.push_back({it->second, i});
                break;
            }
        }
        sort(ranked.begin(), ranked.end());
        vector<string> out;
        for (auto& r : ranked) out.push_back(supported[r.second]);
        return out;
    }
};
