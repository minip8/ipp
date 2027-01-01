#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string linesToRead(string script, string initial) {
        vector<char> speaking;  // first letters of the open parts, innermost last
        string answer;
        size_t at = 0;
        while (at < script.size()) {
            if (script[at] == '<') {
                if (script[at + 1] == '/') speaking.pop_back();
                else speaking.push_back(script[at + 1]);
                at = script.find('>', at) + 1;
                continue;
            }
            size_t end = min(script.find('<', at), script.size());
            size_t first = script.find_first_not_of(' ', at);
            if (first < end && !speaking.empty() && speaking.back() == initial[0]) {
                size_t last = script.find_last_not_of(' ', end - 1);
                if (!answer.empty()) answer += ' ';
                answer.append(script, first, last - first + 1);
            }
            at = end;
        }
        return answer;
    }
};
