#include <bits/stdc++.h>
using namespace std;

class Templates {
    unordered_map<string, string> values;
    unordered_map<string, string> done;  // expansions finished during this call
    unordered_set<string> open;          // names on the current chain

    bool expandInto(const string& text, string& out) {
        for (size_t i = 0; i < text.size(); i++) {
            size_t close = text[i] == '%' ? text.find('%', i + 1) : string::npos;
            if (close == string::npos) {
                out += text[i];
                continue;
            }
            string name = text.substr(i + 1, close - i - 1);
            i = close;
            if (name.empty()) {
                out += '%';
            } else if (!values.count(name)) {
                out += '%' + name + '%';
            } else {
                if (!done.count(name)) {
                    if (!open.insert(name).second) return false;
                    string value;
                    if (!expandInto(values[name], value)) return false;
                    open.erase(name);
                    done[name] = value;
                }
                out += done[name];
            }
        }
        return true;
    }

public:
    void set(string name, string value) { values[name] = value; }

    string expand(string text) {
        done.clear();
        open.clear();
        string out;
        return expandInto(text, out) ? out : "<cycle>";
    }
};
