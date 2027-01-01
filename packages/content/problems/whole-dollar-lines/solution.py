class Solution:
    def roundLines(self, cents: list[int], total: int) -> list[int]:
        dollars = [c // 100 for c in cents]
        up = total - sum(dollars)
        partial = [i for i, c in enumerate(cents) if c % 100]
        if not 0 <= up <= len(partial):
            return []
        partial.sort(key=lambda i: -(cents[i] % 100))  # stable: earlier lines first among equals
        for i in partial[:up]:
            dollars[i] += 1
        return dollars
