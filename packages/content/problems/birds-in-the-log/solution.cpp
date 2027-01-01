#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Node {
        unordered_map<string, int> next;
        int name = -1;  // index of the name that ends here
    };

    static vector<string> wordsOf(const string& text) {
        vector<string> words;
        string word;
        for (unsigned char c : text) {
            if (isalpha(c)) {
                word += (char)tolower(c);
            } else if (!word.empty()) {
                words.push_back(word);
                word.clear();
            }
        }
        if (!word.empty()) words.push_back(word);
        return words;
    }

public:
    vector<string> birdsSeen(vector<string>& names, vector<string>& codes, string log) {
        vector<Node> trie(1);
        for (int i = 0; i < (int)names.size(); i++) {
            int at = 0;
            for (auto& word : wordsOf(names[i])) {
                auto [it, added] = trie[at].next.try_emplace(word, (int)trie.size());
                at = it->second;
                if (added) trie.emplace_back();
            }
            trie[at].name = i;
        }

        vector<string> words = wordsOf(log), answer;
        unordered_set<string> seen;
        size_t i = 0;
        while (i < words.size()) {
            int at = 0, name = -1;
            size_t end = i + 1;
            for (size_t j = i; j < words.size(); j++) {
                auto it = trie[at].next.find(words[j]);
                if (it == trie[at].next.end()) break;
                at = it->second;
                if (trie[at].name >= 0) {
                    name = trie[at].name;
                    end = j + 1;
                }
            }
            if (name >= 0 && seen.insert(codes[name]).second) answer.push_back(codes[name]);
            i = end;
        }
        return answer;
    }
};
