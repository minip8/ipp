class FallingShapes:
    def __init__(self, rows: int, cols: int):
        self.rows, self.cols = rows, cols
        self.settled = [[False] * cols for _ in range(rows)]
        self.cells = []  # offsets of the falling shape inside its square; empty if none is falling
        self.size = self.row = self.col = 0
        self.over = False

    def _fits(self, cells, row: int, col: int) -> bool:
        return all(
            0 <= row + r < self.rows and 0 <= col + c < self.cols and not self.settled[row + r][col + c]
            for r, c in cells
        )

    def _place(self, cells, row: int, col: int) -> bool:
        if not cells or not self._fits(cells, row, col):
            return False
        self.cells, self.row, self.col = cells, row, col
        return True

    def _settle(self) -> int:
        for r, c in self.cells:
            self.settled[self.row + r][self.col + c] = True
        self.cells = []
        kept = [line for line in self.settled if not all(line)]
        removed = self.rows - len(kept)
        self.settled = [[False] * self.cols for _ in range(removed)] + kept
        return removed

    def spawn(self, shape: list[str]) -> bool:
        if self.over or self.cells:
            return False
        self.size = len(shape)
        cells = [(r, c) for r, line in enumerate(shape) for c, x in enumerate(line) if x == "#"]
        self.over = not self._place(cells, 0, (self.cols - self.size) // 2)
        return not self.over

    def shift(self, dc: int) -> bool:
        return self._place(self.cells, self.row, self.col + dc)

    def turn(self) -> bool:
        return self._place([(c, self.size - 1 - r) for r, c in self.cells], self.row, self.col)

    def step(self) -> bool:
        if self._place(self.cells, self.row + 1, self.col):
            return True
        self._settle()
        return False

    def drop(self) -> int:
        while self._place(self.cells, self.row + 1, self.col):
            pass
        return self._settle()

    def screen(self) -> list[str]:
        out = [["#" if x else "." for x in line] for line in self.settled]
        for r, c in self.cells:
            out[self.row + r][self.col + c] = "o"
        return ["".join(line) for line in out]
