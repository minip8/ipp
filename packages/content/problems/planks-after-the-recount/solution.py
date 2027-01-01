class Solution:
    def finalStock(self, stock: list[list[int]], recounts: list[list[int]]) -> list[list[int]]:
        count = dict(stock)
        for length, c in recounts:
            if c:
                count[length] = c
            else:
                count.pop(length, None)
        return [[length, count[length]] for length in sorted(count)]
