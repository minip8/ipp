class Solution:
    def noticeLog(self, passes: list[list[str]], changes: list[list[str]]) -> list[str]:
        own: dict[str, list[int]] = {p[0]: [] for p in passes}
        for i, change in enumerate(changes):
            own[change[1]].append(i)

        lines = []  # (day, 0 for a change or 1 for a notice, position, text)
        for i, (name, tier, start, length) in enumerate(passes):
            since = int(start)  # the first day on which `end` and `tier` hold
            end = since + int(length)
            lines.append((since, 1, i, f"{since} {name} {tier} started"))
            for j in own[name]:
                day = int(changes[j][0])
                if since <= end - 7 < day:
                    lines.append((end - 7, 1, i, f"{end - 7} {name} {tier} reminder"))
                if changes[j][2] == "tier":
                    tier, word = changes[j][3], "switched"
                else:
                    end, word = end + int(changes[j][3]), "extended"
                lines.append((day, 0, j, f"{day} {name} {tier} {word}"))
                since = day
            if since <= end - 7:
                lines.append((end - 7, 1, i, f"{end - 7} {name} {tier} reminder"))
            lines.append((end, 1, i, f"{end} {name} {tier} ended"))
        # The sort is stable, so "started" stays before a "reminder" of the same day.
        lines.sort(key=lambda line: line[:3])
        return [line[3] for line in lines]
