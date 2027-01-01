import re


class Solution:
    def birdsSeen(self, names: list[str], codes: list[str], log: str) -> list[str]:
        root = {}  # word -> child node; the key "" holds the code of a name that ends here
        for name, code in zip(names, codes):
            node = root
            for word in name.lower().split():
                node = node.setdefault(word, {})
            node[""] = code

        words = re.findall(r"[a-z]+", log.lower())
        seen = {}  # keeps the order of insertion
        i = 0
        while i < len(words):
            node, end, code = root, i + 1, None
            for j in range(i, len(words)):
                node = node.get(words[j])
                if node is None:
                    break
                if "" in node:
                    end, code = j + 1, node[""]
            if code is not None:
                seen[code] = True
            i = end
        return list(seen)
