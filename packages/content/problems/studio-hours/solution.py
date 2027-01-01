from bisect import bisect_left, insort


class StudioAccount:
    def __init__(self):
        self.passes = []  # [last, id, first, minutes left], sorted

    def _valid(self, day):
        start = bisect_left(self.passes, [day])
        return [p for p in self.passes[start:] if p[2] <= day]

    def grant(self, id: int, minutes: int, first: int, last: int) -> None:
        insort(self.passes, [last, id, first, minutes])

    def spend(self, day: int, minutes: int) -> bool:
        valid = self._valid(day)
        if sum(p[3] for p in valid) < minutes:
            return False
        for p in valid:
            taken = min(p[3], minutes)
            p[3] -= taken
            minutes -= taken
            if minutes == 0:
                break
        return True

    def balance(self, day: int) -> int:
        return sum(p[3] for p in self._valid(day))
