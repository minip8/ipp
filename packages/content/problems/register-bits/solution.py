class Register:
    def __init__(self, value: int):
        self.x = value

    def swapNeighbours(self) -> int:
        self.x = (self.x & 0x55555555) << 1 | (self.x & 0xAAAAAAAA) >> 1
        return self.x

    def swapPositions(self, i: int, j: int) -> int:
        differ = (self.x >> i ^ self.x >> j) & 1
        self.x ^= differ << i | differ << j
        return self.x

    def parity(self) -> int:
        x = self.x
        x ^= x >> 16
        x ^= x >> 8
        x ^= x >> 4
        x ^= x >> 2
        x ^= x >> 1
        return x & 1
