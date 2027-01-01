from collections import deque


class RadioCheck:
    def __init__(self):
        self.ahead = {}  # game -> (station that is ahead, its moves that the other has not said)
        self.count = 0
        self.differ = False

    def hear(self, radio: int, game: int, move: str) -> bool:
        if self.differ:
            return False
        if game not in self.ahead:
            self.ahead[game] = (radio, deque())
        leader, moves = self.ahead[game]
        if radio == leader:
            moves.append(move)
            self.count += 1
            return True
        if moves.popleft() != move:
            self.differ = True
            self.ahead.clear()
            self.count = 0
            return False
        self.count -= 1
        if not moves:
            del self.ahead[game]
        return True

    def waiting(self) -> int:
        return self.count

    def same(self) -> bool:
        return not self.differ and self.count == 0
