class Solution:
    def countWalks(self, field: list[str], most: int) -> int:
        MOD = 1_000_000_007
        none = [0] * (most + 1)
        # above[c][u]: walks to column c of the row above through u nettle squares
        above = [none] * len(field[0])
        above[0] = [1] + [0] * most  # one way to enter the first square
        for row in field:
            left = none
            current = []
            for square, up in zip(row, above):
                here = [(a + b) % MOD for a, b in zip(up, left)]
                if square == "#":
                    here = [0] + here[:-1]
                current.append(here)
                left = here
            above = current
        return sum(above[-1]) % MOD
