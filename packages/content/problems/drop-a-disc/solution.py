class DiscGame:
    def __init__(self, width: int, height: int, n: int):
        self.width, self.height, self.n = width, height, n
        self.player = 1  # 0 once the game is over
        self.heights = {}  # column -> number of discs
        self.owner = {}  # (column, row) -> player, row 0 on the floor

    def drop(self, column: int) -> str:
        if not self.player or (self.width and not 0 <= column < self.width):
            return "illegal"
        row = self.heights.get(column, 0)
        if self.height and row == self.height:
            return "illegal"
        self.heights[column] = row + 1
        self.owner[column, row] = self.player
        if self._wins(column, row):
            self.player = 0
            return "win"
        if self.width and self.height and len(self.owner) == self.width * self.height:
            self.player = 0
            return "draw"
        self.player = 3 - self.player
        return "ok"

    def _wins(self, column: int, row: int) -> bool:
        owner, player = self.owner, self.player
        for dc, dr in (1, 0), (0, 1), (1, 1), (1, -1):
            length = 1
            for way in 1, -1:
                c, r = column + way * dc, row + way * dr
                while owner.get((c, r)) == player:
                    length += 1
                    c += way * dc
                    r += way * dr
            if length >= self.n:
                return True
        return False
