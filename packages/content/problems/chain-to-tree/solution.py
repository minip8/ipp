class Solution:
    def build(self, next: list[int], head: int) -> list[list[int]]:
        n = len(next)
        left, right = [-1] * n, [-1] * n
        at = head  # the first record that is not in the tree yet

        def grow(size):
            """Makes a tree of the next `size` records and returns its root."""
            nonlocal at
            if size == 0:
                return -1
            before = grow(size // 2)
            root = at
            at = next[root]
            left[root] = before
            right[root] = grow(size - 1 - size // 2)
            return root

        grow(n)
        return [left, right]
