class Solution:
    def planMoves(self, cash: list[int], minimum: int) -> list[list[int]]:
        short = [[i, minimum - c] for i, c in enumerate(cash) if c < minimum]
        spare = [[i, c - minimum] for i, c in enumerate(cash) if c > minimum]
        moves = []
        s = g = 0
        while s < len(short) and g < len(spare):
            amount = min(short[s][1], spare[g][1])
            moves.append([spare[g][0], short[s][0], amount])
            short[s][1] -= amount
            spare[g][1] -= amount
            if short[s][1] == 0:
                s += 1
            if spare[g][1] == 0:
                g += 1
        return moves
