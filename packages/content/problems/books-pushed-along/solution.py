class Shelf:
    SIZE = 400

    def __init__(self, names: list[str], widths: list[int]):
        self.names = []  # blocks of neighbouring books
        self.widths = []  # the same blocks, as widths
        self.total = []  # width of each block
        self.ids = []  # an id for each block; its place in this list is the block's place on the shelf
        self.home = {}  # name -> id of its block
        self.next_id = 0
        for i in range(0, max(1, len(names)), self.SIZE):
            self._add_block(len(self.ids), names[i:i + self.SIZE], widths[i:i + self.SIZE])

    def _add_block(self, at, names, widths):
        self.names.insert(at, names)
        self.widths.insert(at, widths)
        self.total.insert(at, sum(widths))
        self.ids.insert(at, self.next_id)
        for name in names:
            self.home[name] = self.next_id
        self.next_id += 1

    def leftEdge(self, name: str) -> int:
        if name not in self.home:
            return -1
        b = self.ids.index(self.home[name])
        i = self.names[b].index(name)
        return sum(self.total[:b]) + sum(self.widths[b][:i])

    def insert(self, name: str, width: int, index: int) -> bool:
        if name in self.home:
            return False
        b = 0
        while index > len(self.names[b]):
            index -= len(self.names[b])
            b += 1
        names, widths = self.names[b], self.widths[b]
        names.insert(index, name)
        widths.insert(index, width)
        self.total[b] += width
        self.home[name] = self.ids[b]
        if len(names) > 2 * self.SIZE:
            self._add_block(b + 1, names[self.SIZE:], widths[self.SIZE:])
            self.total[b] -= self.total[b + 1]
            del names[self.SIZE:], widths[self.SIZE:]
        return True
