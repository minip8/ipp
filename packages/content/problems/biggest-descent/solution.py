EMPTY = (-2 * 10**9, 2 * 10**9, 0)  # highest, lowest, descent


def join(left, right):
    a, b, c = left
    d, e, f = right
    drop = a - e
    if c > drop:
        drop = c
    if f > drop:
        drop = f
    return (a if a > d else d, b if b < e else e, drop)


class Solution:
    def descents(self, heights: list[int], stages: list[list[int]]) -> list[int]:
        size = 1
        while size < len(heights):
            size *= 2
        tree = [EMPTY] * size + [(h, h, 0) for h in heights] + [EMPTY] * (size - len(heights))
        for i in range(size - 1, 0, -1):
            tree[i] = join(tree[2 * i], tree[2 * i + 1])

        answer = []
        for first, last in stages:
            left = right = EMPTY
            lo, hi = first + size, last + size + 1
            while lo < hi:
                if lo & 1:
                    left = join(left, tree[lo])
                    lo += 1
                if hi & 1:
                    hi -= 1
                    right = join(tree[hi], right)
                lo //= 2
                hi //= 2
            answer.append(join(left, right)[2])
        return answer
