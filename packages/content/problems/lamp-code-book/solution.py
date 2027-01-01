import heapq
from collections import Counter


class LampCode:
    def encode(self, text: str) -> list[str]:
        if not text:
            return ["", ""]
        # The smallest character differs between trees, so the written trees are never compared.
        heap = [(count, c, c) for c, count in Counter(text).items()]
        heapq.heapify(heap)
        while len(heap) > 1:
            weight1, small1, left = heapq.heappop(heap)
            weight2, small2, right = heapq.heappop(heap)
            heapq.heappush(heap, (weight1 + weight2, min(small1, small2), "*" + left + right))
        tree = heap[0][2]
        codes = self._codes(tree)
        return ["".join([codes[c] for c in text]), tree]

    def decode(self, bits: str, tree: str) -> str:
        char_of = {code: c for c, code in self._codes(tree).items()}
        out, code = [], ""
        for bit in bits:
            code += bit
            if code in char_of:
                out.append(char_of[code])
                code = ""
        return "".join(out)

    def _codes(self, tree: str) -> dict[str, str]:
        codes, todo = {}, [""]  # todo: codes of the parts still to be read, next one last
        for c in tree:
            code = todo.pop()
            if c == "*":
                todo.append(code + "1")
                todo.append(code + "0")
            else:
                codes[c] = code or "0"
        return codes
