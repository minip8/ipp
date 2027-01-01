#include <bits/stdc++.h>
using namespace std;

class Solution {
    unordered_map<long long, char> cards;
    unordered_map<long long, long long> far;  // first card of a run of letters -> last card, and the other way round
    long long newest = 0;                     // last letter of the last message called out

    char at(long long number) {
        auto it = cards.find(number);
        return it == cards.end() ? ' ' : it->second;
    }

    bool letter(long long number) { return at(number) >= 'A'; }

    string callOut(long long first, long long last) {
        string text;
        if (first >= last || last <= newest || at(first - 1) != '-' || at(last + 1) != '-') return text;
        for (long long n = first; n <= last; n++) text += at(n);
        newest = last;
        return text;
    }

public:
    vector<string> readPost(vector<long long>& numbers, string signs) {
        vector<string> answer(numbers.size());
        for (size_t i = 0; i < numbers.size(); i++) {
            long long number = numbers[i];
            if (!cards.emplace(number, signs[i]).second) continue;
            bool left = letter(number - 1), right = letter(number + 1);
            if (signs[i] == '-') {
                if (right) answer[i] = callOut(number + 1, far[number + 1]);
                if (left && answer[i].empty()) answer[i] = callOut(far[number - 1], number - 1);
            } else {
                long long first = left ? far[number - 1] : number;
                long long last = right ? far[number + 1] : number;
                far[first] = last;
                far[last] = first;
                answer[i] = callOut(first, last);
            }
        }
        return answer;
    }
};
