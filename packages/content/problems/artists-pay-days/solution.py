class Solution:
    def payList(self, artists: list[str], sales: list[str]) -> list[str]:
        calendar = {}
        for line in artists:
            name, first, every, hold = line.split(" ")
            calendar[name] = (int(first), int(every), int(hold))

        groups: dict[tuple[int, str], tuple[list[int], list[str]]] = {}
        for line in sales:
            id, name, day, cents = line.split(" ")
            first, every, hold = calendar[name]
            cleared = int(day) + hold
            pay_day = first
            if cleared >= first:
                pay_day += ((cleared - first) // every + 1) * every
            amounts, ids = groups.setdefault((pay_day, name), ([], []))
            amounts.append(int(cents))
            ids.append(id)

        out = []
        for (day, name), (amounts, ids) in sorted(groups.items()):
            total = sum(amounts)
            out.append(f"{day} {name} {total // 100}.{total % 100:02d} {','.join(ids)}")
        return out
