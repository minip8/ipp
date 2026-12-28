#include <bits/stdc++.h>
using namespace std;

class Router {
    struct Node {
        unordered_map<string, unique_ptr<Node>> literals;
        unique_ptr<Node> placeholder;
        bool ends = false;
        string handler;
        vector<string> names;
    };
    Node root;

    static vector<string> split(const string& path) {
        vector<string> parts;
        stringstream in(path.substr(1));
        for (string part; getline(in, part, '/');) parts.push_back(part);
        return parts;
    }

    static const Node* match(const Node* node, const vector<string>& parts, size_t at, vector<string>& texts) {
        if (at == parts.size()) return node->ends ? node : nullptr;
        auto it = node->literals.find(parts[at]);
        if (it != node->literals.end())
            if (auto found = match(it->second.get(), parts, at + 1, texts)) return found;
        if (!node->placeholder) return nullptr;
        texts.push_back(parts[at]);
        auto found = match(node->placeholder.get(), parts, at + 1, texts);
        if (!found) texts.pop_back();
        return found;
    }

public:
    Router() {}

    bool add(string pattern, string handler) {
        Node* node = &root;
        vector<string> names;
        for (auto& part : split(pattern)) {
            bool isName = part[0] == '{';
            if (isName) names.push_back(part.substr(1, part.size() - 2));
            auto& child = isName ? node->placeholder : node->literals[part];
            if (!child) child = make_unique<Node>();
            node = child.get();
        }
        if (node->ends) return false;
        node->ends = true;
        node->handler = handler;
        node->names = names;
        return true;
    }

    vector<string> find(string path) {
        vector<string> texts;
        const Node* found = match(&root, split(path), 0, texts);
        if (!found) return {};
        vector<string> out = {found->handler};
        for (size_t i = 0; i < texts.size(); i++) out.push_back(found->names[i] + "=" + texts[i]);
        return out;
    }
};
