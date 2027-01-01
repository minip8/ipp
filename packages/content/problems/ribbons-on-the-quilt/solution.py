class Solution:
    def turnPatches(self, quilt: list[list[int]], turns: int) -> list[list[int]]:
        n = len(quilt)
        for _ in range(turns % 4):
            quilt = [
                [quilt[r][c] if r == c or r + c == n - 1 else quilt[n - 1 - c][r] for c in range(n)]
                for r in range(n)
            ]
        return quilt
