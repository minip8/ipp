class Solution:
    def dayReport(self, payments: list[str], flags: list[str]) -> list[str]:
        earliest = {}  # (kind, name) -> time of its first flag
        for line in flags:
            time, kind, name = line.split(",")
            key = (kind, name)
            earliest[key] = min(int(time), earliest.get(key, int(time)))

        parsed = []
        for line in payments:
            id, time, card, stall, cents = line.split(",")
            parsed.append((int(time), id, card, stall, int(cents)))
        parsed.sort(key=lambda p: p[0])  # stable: equal times keep their order

        never = float("inf")
        report, lost = [], 0
        for time, id, card, stall, cents in parsed:
            flagged = min(earliest.get(("card", card), never), earliest.get(("stall", stall), never))
            if flagged <= time:
                report.append(f"{id},refused")
            else:
                report.append(f"{id},ok")
                if flagged != never:
                    lost += cents
        report.append(f"lost,{lost}")
        return report
