class Solution:
    def finalHeights(self, heights: list[int]) -> list[int]:
        row = list(heights)
        while True:
            new = list(row)
            for i in range(1, len(row) - 1):
                left, here, right = row[i - 1], row[i], row[i + 1]
                if left > here < right:
                    new[i] += 1
                elif left < here > right:
                    new[i] -= 1
            if new == row:
                return row
            row = new
