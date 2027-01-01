class Solution:
    def encode(self, pieces: list[str], text: str) -> list[int]:
        root = {}
        for number, piece in enumerate(pieces):
            node = root
            for ch in piece:
                node = node.setdefault(ch, {})
            node["end"] = number  # cannot clash with a one-character key

        out = []
        at, n = 0, len(text)
        while at < n:
            node, best, after = root, -1, at + 1
            i = at
            while i < n:
                node = node.get(text[i])
                if node is None:
                    break
                i += 1
                if "end" in node:
                    best, after = node["end"], i
            out.append(best)
            at = after
        return out
