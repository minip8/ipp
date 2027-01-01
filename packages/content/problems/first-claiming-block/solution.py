class Solution:
    def firstClaims(self, blocks: list[str], addresses: list[str]) -> list[int]:
        def number(address: str) -> int:
            a, b, c, d = map(int, address.split("."))
            return a << 24 | b << 16 | c << 8 | d

        first = {}  # bits dropped at the end -> {remaining prefix: lowest index}
        for i, block in enumerate(blocks):
            address, n = block.split("/")
            drop = 32 - int(n)
            first.setdefault(drop, {}).setdefault(number(address) >> drop, i)

        none = len(blocks)
        out = []
        for address in addresses:
            x = number(address)
            best = min((table.get(x >> drop, none) for drop, table in first.items()), default=none)
            out.append(best if best < none else -1)
        return out
