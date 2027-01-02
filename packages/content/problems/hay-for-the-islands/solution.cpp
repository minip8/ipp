#include <bits/stdc++.h>
using namespace std;

struct Boat {
    int number;
    int departure;
    int capacity;
    int loaded = 0;

    int free() const { return capacity - loaded; }

    void load(int bales) {
        if (bales > free()) throw logic_error("boat is overloaded");
        loaded += bales;
    }

    void unload(int bales) { loaded -= bales; }
};

// The boats in the order in which they leave.
class Timetable {
    vector<shared_ptr<Boat>> boats;
    unordered_map<int, shared_ptr<Boat>> byNumber;

    static bool isBefore(const Boat& a, const Boat& b) {
        return tie(a.departure, a.number) < tie(b.departure, b.number);
    }

public:
    void add(const Boat& boat) {
        auto shared = make_shared<Boat>(boat);
        size_t at = boats.size();
        while (at > 0 && isBefore(boat, *boats[at - 1])) --at;
        boats.insert(boats.begin() + at, shared);
        byNumber[boat.number] = shared;
    }

    Boat& get(int number) { return *byNumber.at(number); }

    // The boats that leave at one of these times or in between.
    vector<shared_ptr<Boat>> between(int first, int last) const {
        vector<shared_ptr<Boat>> found;
        for (const auto& boat : boats) {
            if (boat->departure < first) continue;
            if (boat->departure > last) break;
            found.push_back(boat);
        }
        return found;
    }
};

// Which boats carry an order, and how many bales each.
struct Booking {
    int order;
    vector<vector<int>> parts = {};

    void add(const Boat& boat, int bales) { parts.push_back({boat.number, bales}); }
};

class Harbour {
    Timetable timetable;
    map<int, Booking> bookings;  // by order

    bool isValid(int ready, int latest, int bales) const { return bales > 0 && ready <= latest; }

public:
    Harbour() {}

    void addBoat(int number, int departure, int capacity) { timetable.add({number, departure, capacity}); }

    // Books the whole order or nothing. Returns {boat, bales} for each boat used.
    vector<vector<int>> processOrder(int order, int ready, int latest, int bales) {
        if (!isValid(ready, latest, bales)) return {};
        auto boats = timetable.between(ready, latest);
        long long room = 0;
        for (const auto& boat : boats) room += boat->free();
        if (room < bales) return {};
        Booking booking{order};
        for (const auto& boat : boats) {
            int part = min(bales, boat->free());
            if (part == 0) continue;
            boat->load(part);
            booking.add(*boat, part);
            bales -= part;
        }
        bookings[order] = booking;
        return booking.parts;
    }

    // Takes the order off its boats. Returns false if it is not booked.
    bool cancel(int order) {
        auto it = bookings.find(order);
        if (it == bookings.end()) return false;
        for (const auto& part : it->second.parts) timetable.get(part[0]).unload(part[1]);
        bookings.erase(it);
        return true;
    }

    // How many more bales the boat can take.
    int free(int number) { return timetable.get(number).free(); }

    // The orders that are on the boat, with the lowest first.
    vector<int> orders(int number) {
        vector<int> found;
        for (const auto& [order, booking] : bookings) {
            for (const auto& part : booking.parts) {
                if (part[0] == number) found.push_back(order);
            }
        }
        return found;
    }
};
