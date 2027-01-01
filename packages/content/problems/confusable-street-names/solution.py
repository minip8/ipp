class Solution:
    def confusable(self, names: list[str]) -> list[str]:
        known = set(names)
        lengths = sorted({len(name) for name in names})

        def contains_other(name):
            n = len(name)
            for size in lengths:
                if size >= n:
                    return False
                for start in range(n - size + 1):
                    if name[start:start + size] in known:
                        return True
            return False

        return [name for name in names if contains_other(name)]
