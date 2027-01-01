from bisect import bisect_left, bisect_right


class PassBook:
    def __init__(self, passes: list[list[int]]):
        self.firsts = sorted(p[0] for p in passes)
        self.lasts = sorted(p[1] for p in passes)
        self.peak = max(self.valid(self.firsts))  # the count only ever goes up on a first day

    def most(self) -> int:
        return self.peak

    def valid(self, days: list[int]) -> list[int]:
        # started by that day, minus ended before it
        return [bisect_right(self.firsts, d) - bisect_left(self.lasts, d) for d in days]
