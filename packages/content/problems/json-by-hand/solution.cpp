#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Invalid {};

    string text;
    size_t at = 0;
    vector<string> steps;
    vector<vector<string>> found;

    char peek() const { return at < text.size() ? text[at] : '\0'; }  // '\0' fits nothing

    void expect(const string& expected) {
        for (char c : expected) {
            if (peek() != c) throw Invalid{};
            at++;
        }
    }

    void space() {
        while (peek() == ' ' || peek() == '\t' || peek() == '\n' || peek() == '\r') at++;
    }

    void emit(string kind, string value) {
        vector<string> entry = {move(kind), move(value)};
        entry.insert(entry.end(), steps.begin(), steps.end());
        found.push_back(move(entry));
    }

    // Reads one value and the whitespace on both sides of it.
    void value() {
        space();
        char c = peek();
        if (c == '{' || c == '[') {
            container(c == '{');
        } else if (c == '"') {
            emit("string", str());
        } else if (c == 't' || c == 'f') {
            string word = c == 't' ? "true" : "false";
            expect(word);
            emit("bool", word);
        } else if (c == 'n') {
            expect("null");
            emit("null", "null");
        } else {
            emit("number", number());
        }
        space();
    }

    void container(bool isObject) {
        char closing = isObject ? '}' : ']';
        at++;
        space();
        if (peek() == closing) {
            at++;
            emit(isObject ? "object" : "array", "");
            return;
        }
        for (int index = 0;; index++) {
            if (isObject) {
                space();
                steps.push_back(str());
                space();
                expect(":");
            } else {
                steps.push_back(to_string(index));
            }
            value();
            steps.pop_back();
            if (peek() != ',') break;
            at++;
        }
        expect(string(1, closing));
    }

    string str() {
        expect("\"");
        string out;
        while (peek() != '"') {
            char c = peek();
            if ((unsigned char)c < 32) throw Invalid{};  // also the end of the text
            at++;
            if (c == '\\') {
                c = peek();
                if (c == 'n') out += '\n';
                else if (c == 't') out += '\t';
                else if (c == '"' || c == '\\' || c == '/') out += c;
                else throw Invalid{};
                at++;
            } else {
                out += c;
            }
        }
        at++;
        return out;
    }

    void digits() {
        if (!isdigit((unsigned char)peek())) throw Invalid{};
        while (isdigit((unsigned char)peek())) at++;
    }

    string number() {
        size_t start = at;
        if (peek() == '-') at++;
        if (peek() == '0') at++;
        else digits();
        if (peek() == '.') {
            at++;
            digits();
        }
        if (peek() == 'e' || peek() == 'E') {
            at++;
            if (peek() == '+' || peek() == '-') at++;
            digits();
        }
        return text.substr(start, at - start);
    }

public:
    vector<vector<string>> readJson(string input) {
        text = move(input);
        at = 0;
        steps.clear();
        found.clear();
        try {
            value();
            if (at < text.size()) throw Invalid{};
        } catch (const Invalid&) {
            return {{"error", to_string(at)}};
        }
        return found;
    }
};
