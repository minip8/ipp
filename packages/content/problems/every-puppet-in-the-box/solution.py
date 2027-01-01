class Solution:
    def puppets(self, parts: list[list[str]], clashes: list[list[str]]) -> list[list[str]]:
        by_kind = {}
        for kind, name in parts:
            by_kind.setdefault(kind, []).append(name)
        choices = [sorted(by_kind[kind]) for kind in sorted(by_kind)]
        clash = {name: set() for _, name in parts}
        for a, b in clashes:
            clash[a].add(b)
            clash[b].add(a)

        found, chosen = [], []

        def build():
            if len(chosen) == len(choices):
                found.append(chosen[:])
                return
            for name in choices[len(chosen)]:
                if clash[name].isdisjoint(chosen):
                    chosen.append(name)
                    build()
                    chosen.pop()

        build()
        return found
