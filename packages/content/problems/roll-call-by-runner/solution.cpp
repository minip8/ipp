#include <bits/stdc++.h>
using namespace std;

class Camp {
    static constexpr int PATIENCE = 1001;  // a question and its answer need at most 2 * 50 * 10 minutes

    int me, parent;
    vector<int> children;
    function<void(int, string)> send;
    function<void(int)> remind;
    function<void(string, string)> report;
    map<string, map<int, string>> heard;  // question -> child -> its answer
    map<string, string> answer;           // question -> the finished answer of this camp

    void finish(const string& question) {
        const auto& got = heard[question];
        if (got.size() < children.size()) return;
        if (question == "count") {
            int total = 1;
            for (const auto& [child, text] : got) total += stoi(text);
            answer[question] = to_string(total);
        } else {
            string shape = to_string(me);
            for (size_t i = 0; i < children.size(); ++i)
                shape += (i == 0 ? "(" : ",") + got.at(children[i]);
            if (!children.empty()) shape += ")";
            answer[question] = shape;
        }
        passUp(question);
    }

    void passUp(const string& question) {
        if (parent == -1) report(question, answer[question]);
        else send(parent, "tell " + question + " " + answer[question]);
    }

public:
    Camp(int me, int parent, vector<int> children,
         function<void(int to, string text)> send,
         function<void(int minutes)> remind,
         function<void(string question, string answer)> report)
        : me(me), parent(parent), children(move(children)),
          send(move(send)), remind(move(remind)), report(move(report)) {}

    void ask(string question) {
        if (answer.count(question)) {
            passUp(question);
        } else if (!heard.count(question)) {
            heard[question];
            for (int c : children) send(c, "ask " + question);
            if (!children.empty()) remind(PATIENCE);
            finish(question);
        }
    }

    void receive(int sender, string text) {
        istringstream words(text);
        string kind, question, rest;
        words >> kind >> question >> rest;
        if (kind == "ask") {
            ask(question);
        } else if (!answer.count(question)) {
            heard[question][sender] = rest;
            finish(question);
        }
    }

    void wake() {
        bool open = false;
        for (const auto& [question, got] : heard) {
            if (answer.count(question)) continue;
            open = true;
            for (int c : children)
                if (!got.count(c)) send(c, "ask " + question);
        }
        if (open) remind(PATIENCE);
    }
};
