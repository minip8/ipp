class HerdNews:
    def __init__(self):
        self.moves = 0
        self.herds = {}  # herd -> [x, y, log of (move number, dx, dy), followers who are up to date]
        self.read = {}  # person -> {herd: how much of its log is read}
        self.fresh = {}  # person -> herds that moved since the person was up to date

    def _herd(self, herd):
        if herd not in self.herds:
            self.herds[herd] = [0, 0, [], []]
        return self.herds[herd]

    def move(self, herd: int, dx: int, dy: int) -> None:
        h = self._herd(herd)
        h[0] += dx
        h[1] += dy
        h[2].append((self.moves, dx, dy))
        self.moves += 1
        for person in h[3]:
            self.fresh[person].append(herd)
        h[3].clear()

    def follow(self, person: int, herd: int) -> list[int]:
        x, y, log, upToDate = self._herd(herd)
        read = self.read.setdefault(person, {})
        self.fresh.setdefault(person, [])
        if herd not in read:
            upToDate.append(person)
        read[herd] = len(log)
        return [x, y]

    def news(self, person: int) -> list[list[int]]:
        found = []
        read = self.read.get(person, {})
        for herd in self.fresh.get(person, []):
            _, _, log, upToDate = self.herds[herd]
            for i in range(read[herd], len(log)):
                number, dx, dy = log[i]
                found.append((number, herd, dx, dy))
            read[herd] = len(log)
            upToDate.append(person)
        if person in self.fresh:
            self.fresh[person] = []
        found.sort()
        return [[herd, dx, dy] for _, herd, dx, dy in found]
