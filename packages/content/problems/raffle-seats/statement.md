Guests sit in a row at a raffle. Seats are numbered from `0` without gaps, and each guest holds some number of tickets, possibly none. A guest's chance of winning is proportional to the tickets they hold.

Tickets are numbered from `0` in seat order: the guest in seat `0` holds the first ones, the guest in seat `1` the next ones, and so on. So that the results can be checked, **the caller draws the random number** and passes it in.

- `Raffle(counts)` seats guests `0, 1, 2, ...`, where guest `i` sits in seat `i` with `counts[i]` tickets.
- `join(count)` seats a new guest with `count` tickets in the first free seat after everyone else. Guests are numbered in order of arrival and a number is never used again. Returns the new guest's number.
- `winner(ticket)` returns the guest who holds that ticket. Nothing changes.
- `removeWinner(ticket)` returns the guest who holds that ticket, and that guest leaves.
- `removeSeat(seat)` returns the guest in that seat, and that guest leaves. With a random seat, every guest is equally likely.

When a guest leaves, the guest in the **last** seat moves to the empty seat with all their tickets, unless the last seat is the one that was left. Tickets are always numbered by the current seats.

**Example**

```
Raffle([3, 0, 2])      tickets 0 1 2 belong to guest 0, tickets 3 4 to guest 2
winner(2)        -> 0
winner(3)        -> 2
join(4)          -> 3   guest 3 holds tickets 5 to 8
removeWinner(1)  -> 0   guest 3 moves to seat 0; the seats hold guests 3, 1, 2
winner(3)        -> 3   guest 3 now holds tickets 0 to 3
removeSeat(1)    -> 1   guest 2 moves to seat 1
winner(4)        -> 2
```

**Constraints**

- `0 <= counts.length <= 10^5`, at most `10^5` calls
- `0 <= counts[i], count <= 5000`
- `ticket` is at least `0` and less than the number of tickets in the room; `seat` is a seat that is taken
