class Solution:
    def firstMinute(self, rooms: list[str]) -> int:
        width = len(rooms[0]) + 1  # one closed column at the right edge, so that no step wraps around
        cells = "".join(row + "#" for row in rooms) + "#" * width
        goal = len(rooms) * width - 2
        # seen[p][cell]: the cell was reached at the start of a minute of parity p.
        seen = [[c == "#" for c in cells], [c == "#" for c in cells]]
        seen[0][0] = True
        here, minute = [0], 0
        while here:
            if seen[0][goal] or seen[1][goal]:
                return minute
            step = 1 if minute % 2 else width
            minute += 1
            reached, ahead = seen[minute % 2], []
            for cell in here:
                # cell - step may be negative: that indexes the closed cells at the end.
                for to in (cell, cell + step, cell - step):
                    if not reached[to]:
                        reached[to] = True
                        ahead.append(to)
            here = ahead
        return -1
