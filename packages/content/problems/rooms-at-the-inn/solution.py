from bisect import bisect_left


class Inn:
    def __init__(self, rooms: int):
        self.stays = [[] for _ in range(rooms + 1)]  # per room: sorted (arrive, leave), never overlapping
        self.booked = {}  # number -> (room, arrive, leave)
        self.made = 0

    def _slot(self, room, arrive, leave):
        """Where the stay belongs in the room's list, or -1 if the room is taken."""
        stays = self.stays[room]
        i = bisect_left(stays, (leave,))
        return i if i == 0 or stays[i - 1][1] <= arrive else -1

    def freeRooms(self, arrive: int, leave: int) -> list[int]:
        return [room for room in range(1, len(self.stays)) if self._slot(room, arrive, leave) >= 0]

    def book(self, room: int, arrive: int, leave: int) -> int:
        i = self._slot(room, arrive, leave)
        if i < 0:
            return 0
        self.stays[room].insert(i, (arrive, leave))
        self.made += 1
        self.booked[self.made] = (room, arrive, leave)
        return self.made

    def lookUp(self, booking: int) -> list[int]:
        return list(self.booked.get(booking, ()))

    def cancel(self, booking: int) -> bool:
        if booking not in self.booked:
            return False
        room, arrive, leave = self.booked.pop(booking)
        stays = self.stays[room]
        del stays[bisect_left(stays, (arrive,))]
        return True
