class Solution:
    def mostBoats(self, crates: list[int], room: int) -> int:
        # A quay is one number with three bits for the count of each weight.
        triples = []
        for a in range(1, 10):
            for b in range(a, 10):
                c = 15 - a - b
                if b <= c <= 9:
                    load = (a, b, c)
                    needs = [(3 * w, load.count(w)) for w in set(load)]
                    triples.append((self.pack(load), needs))
        quays = {self.pack(crates[:room])}
        arrived = room
        boats = 0
        while True:
            fresh = self.pack(crates[arrived:arrived + 3])
            arrived += 3
            following = set()
            for quay in quays:
                for load, needs in triples:
                    for shift, count in needs:
                        if (quay >> shift & 7) < count:
                            break
                    else:
                        following.add(quay - load + fresh)
            if not following:
                return boats
            quays = following
            boats += 1

    def pack(self, weights) -> int:
        return sum(1 << 3 * w for w in weights)
