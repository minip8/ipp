#include <bits/stdc++.h>
using namespace std;

class TicketPile {
    list<int> pile;                                // top at the back
    map<int, vector<list<int>::iterator>> places;  // urgency -> its tickets, nearest the top last

    int take(map<int, vector<list<int>::iterator>>::iterator entry) {
        int urgency = entry->first;
        pile.erase(entry->second.back());
        entry->second.pop_back();
        if (entry->second.empty()) places.erase(entry);
        return urgency;
    }

public:
    TicketPile(vector<int>& urgencies) {
        for (int urgency : urgencies) add(urgency);
    }

    void add(int urgency) {
        pile.push_back(urgency);
        places[urgency].push_back(prev(pile.end()));
    }

    int top() { return pile.empty() ? -1 : pile.back(); }

    // The top ticket is the last one in the list of its urgency.
    int takeTop() { return pile.empty() ? -1 : take(places.find(pile.back())); }

    int most() { return pile.empty() ? -1 : places.rbegin()->first; }

    int takeMost() { return pile.empty() ? -1 : take(prev(places.end())); }
};
