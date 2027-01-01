class Solution:
    def tidyMoves(self, moves: str) -> str:
        opposite = {"U": "D", "D": "U", "L": "R", "R": "L"}
        kept = []
        for move in moves:
            if kept and kept[-1] == opposite[move]:
                kept.pop()
            else:
                kept.append(move)
        return "".join(kept)
