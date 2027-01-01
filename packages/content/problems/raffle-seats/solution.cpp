#include <bits/stdc++.h>
using namespace std;

class Raffle {
    vector<int> guests, counts;  // by seat
    vector<int> tree;            // Fenwick tree over seats, from 1
    int arrived;

    int seatOf(int ticket) {
        int size = guests.size(), seat = 0;
        for (int step = 1 << 20; step; step >>= 1) {
            if (seat + step <= size && tree[seat + step] <= ticket) {
                seat += step;
                ticket -= tree[seat];
            }
        }
        return seat;
    }

public:
    Raffle(vector<int>& counts) : tree(1, 0), arrived(0) {
        for (int count : counts) join(count);
    }

    int join(int count) {
        int i = tree.size(), total = count;
        for (int j = i - 1; j > i - (i & -i); j -= j & -j) total += tree[j];
        tree.push_back(total);
        guests.push_back(arrived);
        counts.push_back(count);
        return arrived++;
    }

    int winner(int ticket) { return guests[seatOf(ticket)]; }

    int removeWinner(int ticket) { return removeSeat(seatOf(ticket)); }

    int removeSeat(int seat) {
        int guest = guests[seat], lastGuest = guests.back(), lastCount = counts.back();
        // No other node covers the last seat, so its node can simply go.
        tree.pop_back();
        guests.pop_back();
        counts.pop_back();
        if (seat < (int)guests.size()) {
            int change = lastCount - counts[seat];
            guests[seat] = lastGuest;
            counts[seat] = lastCount;
            for (int i = seat + 1; i < (int)tree.size(); i += i & -i) tree[i] += change;
        }
        return guest;
    }
};
