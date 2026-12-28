class Solution:
    def countBelow(self, limits: list[int]) -> list[int]:
        return [self.below(n) for n in limits]

    def below(self, n: int) -> int:
        index = 0  # the digits of a plain number, read in binary
        for shift in range(52, -1, -2):
            digit = n >> shift & 3
            if digit >= 2:
                left = shift // 2 + 1  # this digit and all below it become 1
                return index << left | (1 << left) - 1
            index = index << 1 | digit
        return index - 1  # n itself is plain
