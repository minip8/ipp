class MeltingBlocks:
    def __init__(self, blocks: list[list[int]], k: int):
        self.grid = [list(row) for row in blocks]
        self.k = k

    def runs(self) -> list[list[int]]:
        grid, k = self.grid, self.k
        found = [[r, a, r, b] for r, row in enumerate(grid) for a, b in self._stretches(row, k)]
        found += [[a, c, b, c] for c, col in enumerate(zip(*grid)) for a, b in self._stretches(col, k)]
        return found

    @staticmethod
    def _stretches(line, k: int) -> list[tuple[int, int]]:
        found, start = [], 0
        for i in range(1, len(line) + 1):
            if i == len(line) or line[i] != line[start]:
                if line[start] and i - start >= k:
                    found.append((start, i - 1))
                start = i
        return found

    def melt(self) -> int:
        grid = self.grid
        gone = {(r, c) for r1, c1, r2, c2 in self.runs() for r in range(r1, r2 + 1) for c in range(c1, c2 + 1)}
        for c in {c for _, c in gone}:
            write = len(grid) - 1
            for r in range(len(grid) - 1, -1, -1):
                if (r, c) not in gone:
                    grid[write][c] = grid[r][c]
                    write -= 1
            for r in range(write + 1):
                grid[r][c] = 0
        return len(gone)

    def settle(self) -> int:
        rounds = 0
        while self.melt():
            rounds += 1
        return rounds

    def board(self) -> list[list[int]]:
        return [list(row) for row in self.grid]
