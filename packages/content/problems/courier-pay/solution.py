class Solution:
    def totalPay(self, orders: list[list[int]], busy: list[list[int]], rate: int) -> int:
        events = []  # (time, change in active orders, waits, busy ranges)
        for accepted, arrived, collected, delivered in orders:
            events += [(accepted, 1, 0, 0), (delivered, -1, 0, 0), (arrived, 0, 1, 0), (collected, 0, -1, 0)]
        for start, end in busy:
            events += [(start, 0, 0, 1), (end, 0, 0, -1)]
        events.sort(key=lambda e: e[0])
        units = before = active = waiting = peak = 0
        for time, a, w, p in events:
            if time != before:
                units += (time - before) * (waiting or active) * (2 if peak else 1)
                before = time
            active += a
            waiting += w
            peak += p
        return units * rate
