class Solution:
    def fullYears(self, jobs: list[list[str]], today: str) -> int:
        def number(month: str) -> int:
            if month == "now":
                month = today
            return int(month[:4]) * 12 + int(month[5:])

        worked = 0
        covered = -1  # the last month counted so far
        for first, last in sorted((number(a), number(b)) for a, b in jobs):
            if last > covered:
                worked += last - max(first, covered + 1) + 1
                covered = last
        return worked // 12
