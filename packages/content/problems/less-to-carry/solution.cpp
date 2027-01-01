#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Node {
        string kind;
        vector<string> words;  // what follows the kind
        vector<Node> below;
        unordered_set<string> columns;  // of the rows this node gives
    };
    struct Condition {
        string text;
        vector<string> columns;
    };

    unordered_map<string, vector<string>> tableColumns;
    vector<string> answer;

    static vector<string> split(const string& line) {
        istringstream in(line);
        vector<string> words;
        for (string w; in >> w;) words.push_back(w);
        return words;
    }

    static string line(const string& start, const vector<string>& words, const string& between = " ") {
        string out = start;
        for (size_t i = 0; i < words.size(); i++) out += (i ? between : " ") + words[i];
        return out;
    }

    Node parse(vector<string>& plan, size_t& next) {
        Node node;
        node.words = split(plan[next++]);
        node.kind = node.words[0];
        node.words.erase(node.words.begin());
        if (node.kind == "scan") {
            auto& all = tableColumns[node.words[0]];
            node.columns.insert(all.begin(), all.end());
            return node;
        }
        for (int i = 0; i < (node.kind == "join" ? 2 : 1); i++) node.below.push_back(parse(plan, next));
        if (node.kind == "project") {
            node.columns.insert(node.words.begin(), node.words.end());
        } else {
            for (Node& child : node.below) node.columns.insert(child.columns.begin(), child.columns.end());
        }
        return node;
    }

    void place(const vector<Condition>& conditions, unordered_set<string>& needed) {
        if (conditions.empty()) return;
        vector<string> texts;
        for (auto& c : conditions) {
            texts.push_back(c.text);
            needed.insert(c.columns.begin(), c.columns.end());
        }
        answer.push_back(line("filter", texts, " and "));
    }

    static vector<string> only(const vector<string>& columns, const unordered_set<string>& needed) {
        vector<string> kept;
        for (auto& c : columns)
            if (needed.count(c)) kept.push_back(c);
        return kept;
    }

    void write(const Node& node, vector<Condition> pending, unordered_set<string> needed) {
        const auto& w = node.words;
        if (node.kind == "filter") {
            for (size_t i = 0; i < w.size(); i += 4) {
                Condition c{w[i] + " " + w[i + 1] + " " + w[i + 2], {w[i]}};
                if (!isdigit(w[i + 2][0])) c.columns.push_back(w[i + 2]);
                pending.push_back(c);
            }
            write(node.below[0], move(pending), move(needed));
        } else if (node.kind == "project") {
            vector<string> kept = only(w, needed);
            answer.push_back(line("project", kept));
            write(node.below[0], move(pending), unordered_set<string>(kept.begin(), kept.end()));
        } else if (node.kind == "scan") {
            place(pending, needed);
            answer.push_back(line("scan " + w[0], only(tableColumns[w[0]], needed)));
        } else {
            vector<Condition> stay, down[2];
            for (auto& c : pending) {
                int side = node.below[0].columns.count(c.columns[0]) ? 0 : 1;
                bool oneSided = node.below[side].columns.count(c.columns.back());
                (oneSided ? down[side] : stay).push_back(c);
            }
            place(stay, needed);
            needed.insert(w.begin(), w.end());
            answer.push_back(line("join", w));
            unordered_set<string> wanted[2];
            for (auto& c : needed) wanted[node.below[0].columns.count(c) ? 0 : 1].insert(c);
            for (int side : {0, 1}) write(node.below[side], move(down[side]), move(wanted[side]));
        }
    }

public:
    vector<string> improve(vector<string>& tables, vector<string>& plan) {
        for (auto& t : tables) {
            vector<string> words = split(t);
            tableColumns[words[0]] = vector<string>(words.begin() + 1, words.end());
        }
        size_t next = 0;
        Node top = parse(plan, next);
        write(top, {}, top.columns);
        return answer;
    }
};
