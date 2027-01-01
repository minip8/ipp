from typing import Callable


class Solution:
    def findLeak(self, move: Callable[[str], bool], atLeak: Callable[[], bool]) -> bool:
        steps = [("U", "D", -1, 0), ("D", "U", 1, 0), ("L", "R", 0, -1), ("R", "L", 0, 1)]
        seen = {(0, 0)}

        def search(r: int, c: int) -> bool:
            if atLeak():
                return True
            for there, back, dr, dc in steps:
                cell = (r + dr, c + dc)
                if cell in seen or not move(there):
                    continue
                seen.add(cell)
                if search(*cell):
                    return True
                move(back)
            return False

        return search(0, 0)
