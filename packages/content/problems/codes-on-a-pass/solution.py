class Gate:
    def __init__(self, accepted: list[str]):
        self.accepted = accepted
        self.known = set(accepted)

    def unpack(self, packed: str) -> list[str]:
        codes, at = [], 0
        while at < len(packed):
            start = at + 2
            at = start + int(packed[at:start])
            codes.append(packed[start:at])
        return codes

    def exact(self, packed: str) -> list[str]:
        return [code for code in self.unpack(packed) if code in self.known]

    def covered(self, packed: str) -> list[str]:
        codes = self.unpack(packed)
        position = {code: i for i, code in enumerate(codes)}
        groups = [[] for _ in codes]  # accepted codes, by the first code on the pass that covers them
        for code in self.accepted:
            first = min((position[p] for n in range(1, len(code) + 1) if (p := code[:n]) in position), default=None)
            if first is not None:
                groups[first].append(code)
        return [code for group in groups for code in group]
