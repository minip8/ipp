class HostelLog:
    def __init__(self, arrivals: list[str], departures: list[str]):
        self.guests = {}  # id -> [arrived, left]
        self.groups = {}  # id -> [first arrival, last departure, guests still there]
        for line in arrivals:
            time, guest, group = map(int, line.split(","))
            self.guests[guest] = [time, 0]
            span = self.groups.setdefault(group, [time, 0, 0])
            span[0] = min(span[0], time)
            span[2] += 1
        for line in departures:
            time, guest, group = map(int, line.split(","))
            self.guests[guest][1] = time
            span = self.groups[group]
            span[1] = max(span[1], time)
            span[2] -= 1

    def guest(self, id: int) -> list[int]:
        return list(self.guests.get(id, (0, 0)))

    def group(self, id: int) -> list[int]:
        first, last, present = self.groups.get(id, (0, 0, 0))
        return [first, 0 if present else last]
