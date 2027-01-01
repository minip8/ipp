class Solution:
    def longestPath(self, parent: list[int], colours: str) -> int:
        n = len(parent)
        children = [[] for _ in range(n)]
        for i in range(1, n):
            children[parent[i]].append(i)
        order = [0]  # top down; the list grows while it is read
        for node in order:
            order.extend(children[node])

        down = [1] * n  # lanterns on the longest colourful chain going down from here
        best = 1
        for node in reversed(order):
            first = second = 0
            for child in children[node]:
                if colours[child] != colours[node]:
                    if down[child] > first:
                        first, second = down[child], first
                    elif down[child] > second:
                        second = down[child]
            down[node] = first + 1
            best = max(best, first + second + 1)
        return best
