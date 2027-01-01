class Hailstone:
    def __init__(self):
        self.known = {1: 0}  # number -> steps to 1

    def steps(self, n: int) -> int:
        if n < 1:
            return -1
        known = self.known
        path = []
        while n not in known:
            path.append(n)
            n = 3 * n + 1 if n % 2 else n // 2
        count = known[n]
        for m in reversed(path):
            count += 1
            known[m] = count
        return count

    def longest(self, first: int, last: int) -> int:
        best, most = first, -1
        for n in range(first, last + 1):
            count = self.steps(n)
            if count > most:
                best, most = n, count
        return best
