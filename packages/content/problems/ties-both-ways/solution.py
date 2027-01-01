class VillageArchive:
    def __init__(self, reverses: list[list[str]]):
        self.reverse_of = {}
        for a, b in reverses:
            self.reverse_of[a] = b
            self.reverse_of[b] = a
        self.entries = {}  # name -> sorted properties
        self.ties = {}  # (source, relation) -> {target: sorted properties}

    # "=" sorts before every letter, so sorting the "key=value" texts sorts by key.

    def put(self, name: str, props: list[str]) -> bool:
        new = name not in self.entries
        self.entries[name] = sorted(props)
        return new

    def describe(self, name: str) -> list[str]:
        return list(self.entries.get(name, []))

    def connect(self, source: str, relation: str, target: str, props: list[str]) -> bool:
        if source not in self.entries or target not in self.entries:
            return False
        record = sorted(props)
        for s, r, t in self.sides(source, relation, target):
            self.ties.setdefault((s, r), {})[t] = record
        return True

    def disconnect(self, source: str, relation: str, target: str) -> bool:
        if not self.linked(source, relation, target):
            return False
        for s, r, t in self.sides(source, relation, target):
            self.ties[s, r].pop(t, None)  # both sides can be the same place
        return True

    def linked(self, source: str, relation: str, target: str) -> bool:
        return target in self.ties.get((source, relation), ())

    def outgoing(self, source: str, relation: str) -> list[str]:
        targets = self.ties.get((source, relation), {})
        return [" ".join([t, *targets[t]]) for t in sorted(targets)]

    def sides(self, source, relation, target):
        yield source, relation, target
        if relation in self.reverse_of:
            yield target, self.reverse_of[relation], source
