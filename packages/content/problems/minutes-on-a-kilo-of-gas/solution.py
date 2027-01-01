from bisect import bisect_left, bisect_right


class GasLog:
    def __init__(self, rows: list[str]):
        # pilot -> balloon -> (dates, total minutes, total kilos of the first i rows)
        self.groups = {}
        for row in sorted((r.split(",") for r in rows), key=lambda f: f[4]):
            pilot, balloon, minutes, kilos, date = row
            dates, mins, gas = self.groups.setdefault(pilot, {}).setdefault(balloon, ([], [0], [0]))
            dates.append(date)
            mins.append(mins[-1] + int(minutes))
            gas.append(gas[-1] + int(kilos))
        self.groups = {p: sorted(g.items()) for p, g in self.groups.items()}

    def usage(self, pilot: str, first: str, last: str) -> list[str]:
        out = []
        for balloon, (dates, mins, gas) in self.groups.get(pilot, []):
            lo, hi = bisect_left(dates, first), bisect_right(dates, last)
            if lo < hi:
                out.append(f"{balloon} {100 * (mins[hi] - mins[lo]) // (gas[hi] - gas[lo])}")
        return out
