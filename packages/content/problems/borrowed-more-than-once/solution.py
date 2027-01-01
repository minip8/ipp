class Solution:
    def repeatLoans(self, loans: list[int]) -> list[list[int]]:
        count = {}  # keeps the order of the first loans
        for book in loans:
            count[book] = count.get(book, 0) + 1
        by_count = [[] for _ in range(max(count.values()) + 1)]
        for book, c in count.items():
            by_count[c].append(book)
        return [[book, c] for c in range(len(by_count) - 1, 1, -1) for book in by_count[c]]
