class PaperFleets:
    def __init__(self, size: int):
        self.size = size
        self.ship_at = [{}, {}]  # per player: square -> ship number; None once the square is hit
        self.left = [[], []]  # per player and ship: squares not hit yet
        self.afloat = [0, 0]
        self.turn = 0
        self.started = False
        self.won_by = -1

    def place(self, player: int, row: int, col: int, length: int, down: bool) -> bool:
        if self.started:
            return False
        last_row = row + (length - 1 if down else 0)
        last_col = col + (0 if down else length - 1)
        if row < 0 or col < 0 or last_row >= self.size or last_col >= self.size:
            return False
        sheet = self.ship_at[player]
        squares = [(r, c) for r in range(row, last_row + 1) for c in range(col, last_col + 1)]
        if any(square in sheet for square in squares):
            return False
        for square in squares:
            sheet[square] = len(self.left[player])
        self.left[player].append(length)
        self.afloat[player] += 1
        return True

    def fire(self, row: int, col: int) -> str:
        if self.won_by != -1:
            return "over"
        if not self.left[0] or not self.left[1]:
            return "wait"
        if not (0 <= row < self.size and 0 <= col < self.size):
            return "off"
        self.started = True
        shooter, target = self.turn, 1 - self.turn
        self.turn = target
        sheet = self.ship_at[target]
        if (row, col) not in sheet:
            return "miss"
        ship = sheet[row, col]
        if ship is None:
            return "again"
        sheet[row, col] = None
        self.left[target][ship] -= 1
        if self.left[target][ship] > 0:
            return f"hit {ship}"
        self.afloat[target] -= 1
        if self.afloat[target] == 0:
            self.won_by = shooter
        return f"sunk {ship}"

    def winner(self) -> int:
        return self.won_by
