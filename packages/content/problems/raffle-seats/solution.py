class Raffle:
    def __init__(self, counts: list[int]):
        self.guests = list(range(len(counts)))  # seat -> guest
        self.counts = list(counts)  # seat -> tickets
        self.arrived = len(counts)
        self.tree = [0] + self.counts  # Fenwick tree over seats, from 1
        for i in range(1, len(self.tree)):
            parent = i + (i & -i)
            if parent < len(self.tree):
                self.tree[parent] += self.tree[i]

    def join(self, count: int) -> int:
        i = len(self.tree)
        total, j, stop = count, i - 1, i - (i & -i)
        while j > stop:
            total += self.tree[j]
            j -= j & -j
        self.tree.append(total)
        self.guests.append(self.arrived)
        self.counts.append(count)
        self.arrived += 1
        return self.arrived - 1

    def _seat_of(self, ticket: int) -> int:
        tree, size = self.tree, len(self.guests)
        seat, step = 0, 1 << size.bit_length()
        while step:
            after = seat + step
            if after <= size and tree[after] <= ticket:
                seat = after
                ticket -= tree[after]
            step >>= 1
        return seat

    def winner(self, ticket: int) -> int:
        return self.guests[self._seat_of(ticket)]

    def removeWinner(self, ticket: int) -> int:
        return self.removeSeat(self._seat_of(ticket))

    def removeSeat(self, seat: int) -> int:
        guest = self.guests[seat]
        # No other node covers the last seat, so its node can simply go.
        self.tree.pop()
        last_guest, last_count = self.guests.pop(), self.counts.pop()
        if seat < len(self.guests):
            change = last_count - self.counts[seat]
            self.guests[seat], self.counts[seat] = last_guest, last_count
            i = seat + 1
            while i < len(self.tree):
                self.tree[i] += change
                i += i & -i
        return guest
