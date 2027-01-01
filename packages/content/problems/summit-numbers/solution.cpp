#include <bits/stdc++.h>
using namespace std;

class Summits {
public:
    bool isSummit(long long n, int base) {
        vector<int> digits;
        for (; n > 0; n /= base) digits.push_back(n % base);
        set<int> seen(digits.begin(), digits.end());
        if (seen.count(0) || seen.size() < digits.size()) return false;
        for (size_t i = 1; i + 1 < digits.size(); i++)
            if (digits[i] < digits[i - 1] || digits[i] < digits[i + 1]) return false;
        return true;
    }

    long long count(int base) {
        long long m = base - 1;  // digits other than zero
        // Three digits: the largest goes in the middle, the other two either way round.
        // Four digits: two neighbouring inner digits cannot both be the larger one.
        return m + m * (m - 1) + m * (m - 1) * (m - 2) / 3;
    }
};
