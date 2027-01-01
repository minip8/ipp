class Solution:
    def widen(self, row: list[int], lowFirst: bool) -> list[int]:
        five = [(v * 255 + 15) // 31 for v in range(32)]
        six = [(v * 255 + 31) // 63 for v in range(64)]
        low, high = (row[::2], row[1::2]) if lowFirst else (row[1::2], row[::2])
        out = []
        for a, b in zip(low, high):
            pixel = b << 8 | a
            out += (five[pixel >> 11], six[pixel >> 5 & 63], five[pixel & 31])
        return out
