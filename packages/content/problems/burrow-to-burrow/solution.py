class Solution:
    def route(self, order: int, start: int, goal: int) -> str:
        size = [1, 1]  # chambers in a system of each order
        for _ in range(order - 1):
            size.append(1 + size[-1] + size[-2])

        def from_top(chamber: int) -> str:
            k, top, moves = order, 1, []
            while chamber != top:
                first_right = top + 1 + size[k - 1]
                if chamber < first_right:
                    moves.append("L")
                    top += 1
                    k -= 1
                else:
                    moves.append("R")
                    top = first_right
                    k -= 2
            return "".join(moves)

        a, b = from_top(start), from_top(goal)
        common = 0
        while common < min(len(a), len(b)) and a[common] == b[common]:
            common += 1
        return "U" * (len(a) - common) + b[common:]
