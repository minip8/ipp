class ShelfLabels:
    def __init__(self, n: int):
        self.own = [0] * n  # each label's own number
        self.written_in = [0] * n  # the round in which it was written
        self.all = 0  # number of the last writeAll
        self.round = 0  # how many there were

    def read(self, label: int) -> int:
        return self.own[label] if self.written_in[label] == self.round else self.all

    def write(self, label: int, number: int) -> None:
        self.own[label] = number
        self.written_in[label] = self.round

    def writeAll(self, number: int) -> None:
        self.all = number
        self.round += 1
