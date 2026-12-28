class Solution:
    def firstLine(self, k: int, moves: list[int]) -> list[int]:
        columns = {}  # top first, so that the bottom is at the end

        def reach(column, step, row, player):
            """How many of the player's pieces follow each other in this row, up to k."""
            count = 0
            while count < k:
                pieces = columns.get(column, ())
                if row >= len(pieces) or pieces[-1 - row] != player:
                    break
                count += 1
                column += step
            return count

        for i, column in enumerate(moves):
            mine = columns.setdefault(column, [])
            mine.append(1 + i % 2)
            winners = set()
            # Only the run at the bottom of the column can have grown.
            if len(mine) >= k and len(set(mine[-k:])) == 1:
                winners.add(mine[-1])
            # Every piece has new neighbours, but only up to the height of the columns beside it.
            beside = max(len(columns.get(column - 1, ())), len(columns.get(column + 1, ())))
            for row in range(min(len(mine), beside)):
                player = mine[-1 - row]
                if 1 + reach(column - 1, -1, row, player) + reach(column + 1, 1, row, player) >= k:
                    winners.add(player)
            if winners:
                return [i + 1, *sorted(winners)]
        return []
