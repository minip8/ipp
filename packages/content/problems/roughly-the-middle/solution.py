class RoughMiddle:
    def __init__(self):
        self.counts = [0] * 50  # counts[k]: numbers from 2^k up to 2^(k+1) - 1
        self.total = 0

    def add(self, x: int) -> None:
        self.counts[x.bit_length() - 1] += 1
        self.total += 1

    def middle(self) -> int:
        if self.total == 0:
            return 0
        rank = (self.total + 1) // 2
        k = 0
        while self.counts[k] < rank:
            rank -= self.counts[k]
            k += 1
        return 1 << k
