from collections import defaultdict


class Solution:
    def afterTheWhistle(self, orders: list[str]) -> list[str]:
        place_of = {}  # team -> place after the moves
        attacked = set()
        helps = []  # (helper's place, team it helps)
        for order in orders:
            team, place, action, *target = order.split()
            if action == "move":
                place = target[0]
                attacked.add(place)
            elif action == "help":
                helps.append((place, target[0]))
            place_of[team] = place

        strength = dict.fromkeys(place_of, 1)
        for place, target in helps:
            if place not in attacked:
                strength[target] += 1

        strengths_at = defaultdict(list)
        for team, place in place_of.items():
            strengths_at[place].append(strength[team])
        best = {}  # place -> the strength that stays there, if any
        for place, strengths in strengths_at.items():
            top = max(strengths)
            if strengths.count(top) == 1:
                best[place] = top

        return [
            f"{team} {place_of[team] if best.get(place_of[team]) == strength[team] else 'out'}"
            for team in sorted(place_of)
        ]
