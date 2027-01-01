class Solution:
    def divide(self, a: int, b: int) -> list[int]:
        if b == 0:
            return [-1, a]
        top, size = abs(a), abs(b)
        quotient = rest = 0
        for bit in range(31, -1, -1):
            rest = rest << 1 | (top >> bit & 1)
            if rest >= size:
                rest -= size
                quotient |= 1 << bit
        if (a < 0) != (b < 0):
            quotient = -quotient
        if quotient == 1 << 31:  # only for -2^31 / -1, which wraps around
            quotient = -quotient
        return [quotient, -rest if a < 0 else rest]
