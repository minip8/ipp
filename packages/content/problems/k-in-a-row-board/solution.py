class LineGame:
    def __init__(self, rows: int, cols: int, k: int):
        self.rows, self.cols, self.k = rows, cols, k
        self.next = 1  # None once the game is over
        self.marks = {}  # (row, col) -> player

    def play(self, player: int, row: int, col: int) -> str:
        inside = 0 <= row < self.rows and 0 <= col < self.cols
        if player != self.next or not inside or (row, col) in self.marks:
            return "illegal"
        self.marks[row, col] = player
        self.next = None
        for dr, dc in (0, 1), (1, 0), (1, 1), (1, -1):
            if self._run(player, row, col, dr, dc) + 1 + self._run(player, row, col, -dr, -dc) >= self.k:
                return "win"
        if len(self.marks) == self.rows * self.cols:
            return "draw"
        self.next = 3 - player
        return "ok"

    def _run(self, player: int, row: int, col: int, dr: int, dc: int) -> int:
        """The player's marks in a row, starting beside (row, col) and going one way."""
        length = 0
        while self.marks.get((row + dr, col + dc)) == player:
            row, col = row + dr, col + dc
            length += 1
        return length
