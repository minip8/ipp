class Solution:
    def commonTrios(self, scans: list[list[int]]) -> list[list[int]]:
        by_visitor = {}
        for visitor, time, stop in scans:
            by_visitor.setdefault(visitor, []).append((time, stop))
        visitors = {}  # trio -> number of different visitors
        for rides in by_visitor.values():
            rides.sort()
            stops = [stop for _, stop in rides]
            for trio in set(zip(stops, stops[1:], stops[2:])):
                visitors[trio] = visitors.get(trio, 0) + 1
        ranked = sorted(visitors.items(), key=lambda e: (-e[1], e[0]))
        return [[*trio, count] for trio, count in ranked]
