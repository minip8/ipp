#include <bits/stdc++.h>
using namespace std;

class Solution {
    unordered_map<string, vector<string>> meaning;
    vector<long long> stack;
    unordered_set<string> active;  // the names whose meaning is being carried out now

    // Returns the error, or "" if there is none.
    string carryOut(const vector<string>& tokens) {
        for (const string& token : tokens) {
            if (token == "+" || token == "-" || token == "*" || token == "swap") {
                if (stack.size() < 2) return "empty";
                const long long right = stack.back();
                stack.pop_back();
                long long& top = stack.back();
                if (token == "+") top += right;
                else if (token == "-") top -= right;
                else if (token == "*") top *= right;
                else stack.push_back(exchange(top, right));
            } else if (token == "dup" || token == "drop") {
                if (stack.empty()) return "empty";
                if (token == "dup") stack.push_back(stack.back());
                else stack.pop_back();
            } else if (isalpha(static_cast<unsigned char>(token[0]))) {
                auto it = meaning.find(token);
                if (it == meaning.end()) return "unknown";
                if (!active.insert(token).second) return "loop";
                const string error = carryOut(it->second);
                if (!error.empty()) return error;
                active.erase(token);
            } else {
                stack.push_back(stoll(token));
            }
        }
        return "";
    }

public:
    vector<string> runLines(vector<string>& lines) {
        vector<string> out;
        for (const string& line : lines) {
            vector<string> tokens;
            istringstream in(line);
            for (string token; in >> token;) tokens.push_back(token);
            if (tokens.size() > 1 && tokens[1] == "=") {
                meaning[tokens[0]] = vector<string>(tokens.begin() + 2, tokens.end());
                continue;
            }
            stack.clear();
            active.clear();
            const string error = carryOut(tokens);
            if (!error.empty()) out.push_back(error);
            else if (stack.size() == 1) out.push_back(to_string(stack[0]));
            else out.push_back(stack.empty() ? "empty" : "left over");
        }
        return out;
    }
};
