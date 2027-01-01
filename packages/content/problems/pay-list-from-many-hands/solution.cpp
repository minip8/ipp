#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Person {
        int start;  // as yyyymmdd
        long long cents;
    };

    static string trim(const string& s) {
        size_t from = s.find_first_not_of(' ');
        return from == string::npos ? "" : s.substr(from, s.find_last_not_of(' ') - from + 1);
    }

    static string lower(string s) {
        for (char& c : s) c = tolower((unsigned char)c);
        return s;
    }

    static vector<string> split(const string& s, char separator) {
        vector<string> parts(1);
        for (char c : s) {
            if (c == separator) parts.emplace_back();
            else parts.back() += c;
        }
        return parts;
    }

    // The value of `s` if it is `least` to `most` digits, otherwise -1.
    static int number(const string& s, size_t least, size_t most) {
        if (s.size() < least || s.size() > most) return -1;
        int value = 0;
        for (char c : s) {
            if (c < '0' || c > '9') return -1;
            value = value * 10 + (c - '0');
        }
        return value;
    }

    static int realDate(int year, int month, int day) {
        static const int DAYS[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
        if (year < 1900 || year > 2099 || month < 1 || month > 12) return -1;
        bool leap = (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;
        int last = DAYS[month - 1] + (month == 2 && leap);
        return day >= 1 && day <= last ? year * 10000 + month * 100 + day : -1;
    }

    static int readDate(const string& cell) {
        if (auto p = split(cell, '-'); p.size() == 3)
            return realDate(number(p[0], 4, 4), number(p[1], 2, 2), number(p[2], 2, 2));
        if (auto p = split(cell, '/'); p.size() == 3) {
            int a = number(p[0], 1, 2), b = number(p[1], 1, 2), year = number(p[2], 4, 4);
            int dayFirst = realDate(year, b, a);
            return dayFirst != -1 ? dayFirst : realDate(year, a, b);
        }
        if (auto p = split(cell, ' '); p.size() == 3) {
            static const vector<string> MONTHS = {"jan", "feb", "mar", "apr", "may", "jun",
                                                  "jul", "aug", "sep", "oct", "nov", "dec"};
            auto month = find(MONTHS.begin(), MONTHS.end(), lower(p[1]));
            if (month != MONTHS.end())
                return realDate(number(p[2], 4, 4), int(month - MONTHS.begin()) + 1, number(p[0], 1, 2));
        }
        return -1;
    }

    static long long readSalary(string cell) {
        for (string mark : {"$", "EUR", "GBP"}) {
            if (cell.rfind(mark, 0) == 0) {
                cell = trim(cell.substr(mark.size()));
                break;
            }
        }
        auto p = split(cell, '.');
        long long whole = number(p[0], 1, 9), cents = p.size() == 2 ? number(p[1], 2, 2) : 0;
        return p.size() > 2 || whole < 0 || cents < 0 ? -1 : whole * 100 + cents;
    }

    static map<int, Person> read(const string& text) {
        auto lines = split(text, '\n');
        char separator = lines[0].find('\t') != string::npos ? '\t' : ',';
        auto names = split(lines[0], separator);
        size_t idAt = 0, startAt = 0, salaryAt = 0;
        for (size_t i = 0; i < names.size(); i++) {
            string name = lower(trim(names[i]));
            if (name == "id") idAt = i;
            if (name == "start") startAt = i;
            if (name == "salary") salaryAt = i;
        }
        map<int, Person> people;
        for (size_t i = 1; i < lines.size(); i++) {
            auto cells = split(lines[i], separator);
            if (cells.size() != names.size()) continue;
            int id = number(trim(cells[idAt]), 1, 9), start = readDate(trim(cells[startAt]));
            long long cents = readSalary(trim(cells[salaryAt]));
            if (id >= 0 && start >= 0 && cents >= 0) people[id] = {start, cents};
        }
        return people;
    }

public:
    vector<int> payQuestions(string text, int limit) {
        auto people = read(text);
        int richer = 0, first = -1, second = -1;
        set<long long> salaries;
        for (auto& [id, p] : people) {  // by id, so the smallest id wins a tie
            richer += p.cents > limit * 100LL;
            if (first == -1 || p.start < people[first].start) first = id;
            salaries.insert(p.cents);
        }
        if (salaries.size() > 1) {
            long long wanted = *next(salaries.rbegin());
            for (auto& [id, p] : people)
                if (second == -1 && p.cents == wanted) second = id;
        }
        return {richer, first, second};
    }
};
