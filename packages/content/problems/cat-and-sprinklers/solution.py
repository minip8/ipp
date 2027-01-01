class Solution:
    def longestDash(self, rows: int, cols: int, cat: list[int], sprinklers: list[list[int]]) -> int:
        r, c = cat
        above, below, left, right = -1, rows, -1, cols
        for wet_row, wet_col in sprinklers:
            if wet_row < r:
                above = max(above, wet_row)
            else:
                below = min(below, wet_row)
            if wet_col < c:
                left = max(left, wet_col)
            else:
                right = min(right, wet_col)
        return max(r - above, below - r, c - left, right - c) - 1
