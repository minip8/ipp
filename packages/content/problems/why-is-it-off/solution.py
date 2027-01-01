from collections import defaultdict


class Rollouts:
    def __init__(self, rollouts: list[str], needs: str):
        self.rules = {}  # feature -> (countries, {platform: lowest version})
        for line in rollouts:
            feature, countries, versions = line.split(";")
            lowest = dict(v.split(":") for v in versions.split(","))
            self.rules[feature] = set(countries.split(",")), {p: self._version(v) for p, v in lowest.items()}
        self.needs = defaultdict(set)
        self.needed_by = defaultdict(set)
        for line in needs.split("\n"):
            line = line.strip()
            if not line or line[0] == "#":
                continue
            feature, names = line.split(":")
            for name in names.split(","):
                if name.strip():
                    self.needs[feature.strip()].add(name.strip())
                    self.needed_by[name.strip()].add(feature.strip())

    @staticmethod
    def _version(text):
        parts = [int(p) for p in text.split(".")]
        return parts + [0] * (4 - len(parts))

    def check(self, feature: str, country: str, platform: str, version: str, active: list[str]) -> str:
        countries, lowest = self.rules[feature]
        wrong = []
        if "*" not in countries and country not in countries:
            wrong.append("country")
        if platform not in lowest or self._version(version) < lowest[platform]:
            wrong.append("version")
        if wrong:
            return "off: " + ", ".join(wrong)

        have = set(active)
        found, missing = set(), set()  # needed features in rollouts, and in neither list
        stack = [feature]
        while stack:
            for name in self.needs.get(stack.pop(), ()):
                if name in have:
                    continue
                if name not in self.rules:
                    missing.add(name)
                elif name not in found:
                    found.add(name)
                    stack.append(name)
        if feature in found:
            return "off: cycle " + ", ".join(sorted(self._leading_to(feature, found)))
        if self._has_cycle(found):
            return "off: leads to cycle"
        if missing:
            return "off: missing " + ", ".join(sorted(missing))
        return "on"

    def _leading_to(self, feature, among):
        seen, stack = {feature}, [feature]
        while stack:
            for name in self.needed_by.get(stack.pop(), ()):
                if name in among and name not in seen:
                    seen.add(name)
                    stack.append(name)
        return seen

    def _has_cycle(self, among):
        open_needs = {f: sum(n in among for n in self.needs.get(f, ())) for f in among}
        ready = [f for f in among if open_needs[f] == 0]
        removed = 0
        while ready:
            removed += 1
            for name in self.needed_by.get(ready.pop(), ()):
                if name in among:
                    open_needs[name] -= 1
                    if open_needs[name] == 0:
                        ready.append(name)
        return removed < len(among)
