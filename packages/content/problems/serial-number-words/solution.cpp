#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string hiddenWord(string serial) {
        string word;
        for (long long n = stoll(serial); n > 0; n /= 16) {
            int digit = n % 16;
            if (digit >= 2 && digit <= 9) return "-";
            word += digit == 0 ? 'O' : digit == 1 ? 'I' : char('A' + digit - 10);
        }
        reverse(word.begin(), word.end());
        return word;
    }
};
