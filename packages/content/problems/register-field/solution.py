class Solution:
    def writeField(self, word: int, start: int, end: int, value: int) -> int:
        if start > end:
            return word
        mask = ((1 << (end - start + 1)) - 1) << start
        return (word & ~mask) | ((value << start) & mask)
