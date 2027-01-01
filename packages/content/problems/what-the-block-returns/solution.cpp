#include <bits/stdc++.h>
using namespace std;

struct Type {
    string name;  // empty for a tuple
    vector<Type> parts;

    bool isPlaceholder() const { return !name.empty() && isupper((unsigned char)name[0]); }
    bool operator==(const Type& o) const { return name == o.name && parts == o.parts; }
};

class Solution {
    unordered_map<string, Type> bound;

    static Type parse(const string& text, size_t& at) {
        Type type;
        if (text[at] != '(') {
            while (at < text.size() && isalnum((unsigned char)text[at])) type.name += text[at++];
            return type;
        }
        while (text[at] != ')') {
            at++;  // '(' or ','
            type.parts.push_back(parse(text, at));
        }
        at++;
        return type;
    }

    static Type parse(const string& text) {
        size_t at = 0;
        return parse(text, at);
    }

    string match(const Type& want, const Type& got) {  // the error, or ""
        if (want.isPlaceholder()) {
            auto [it, fresh] = bound.try_emplace(want.name, got);
            return fresh || it->second == got ? "" : "error: conflict";
        }
        if (want.name != got.name || want.parts.size() != got.parts.size()) return "error: mismatch";
        for (size_t i = 0; i < want.parts.size(); i++) {
            string error = match(want.parts[i], got.parts[i]);
            if (!error.empty()) return error;
        }
        return "";
    }

    bool isBound(const Type& type) const {  // every placeholder in `type` has a type
        if (type.isPlaceholder()) return bound.count(type.name);
        return all_of(type.parts.begin(), type.parts.end(), [&](const Type& part) { return isBound(part); });
    }

    void print(const Type& type, string& out) {
        if (type.isPlaceholder()) return print(bound.at(type.name), out);
        if (!type.name.empty()) {
            out += type.name;
            return;
        }
        for (size_t i = 0; i < type.parts.size(); i++) {
            out += i ? ',' : '(';
            print(type.parts[i], out);
        }
        out += ')';
    }

public:
    string returnType(vector<string>& inputs, string output, vector<string>& given) {
        bound.clear();
        if (inputs.size() != given.size()) return "error: count";
        for (size_t i = 0; i < inputs.size(); i++) {
            string error = match(parse(inputs[i]), parse(given[i]));
            if (!error.empty()) return error;
        }
        Type result = parse(output);
        // Before building the text: it can be far longer than any answer if a later placeholder is unbound.
        if (!isBound(result)) return "error: unbound";
        string out;
        print(result, out);
        return out;
    }
};
