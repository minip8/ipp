class Solution:
    def rankLanguages(self, wishes: str, supported: list[str]) -> list[str]:
        entries = {}  # target -> (minus the weight, position)
        for position, entry in enumerate(wishes.split(",")):
            target, _, weight = entry.strip().partition(";q=")
            entries[target] = (-float(weight or "1"), position)

        rank = {}
        for language in supported:
            for target in (language, language.split("-")[0], "*"):
                if target in entries:
                    rank[language] = entries[target]
                    break
        return sorted(rank, key=rank.get)
