class Solution:
    def countTrees(self, garden: list[int], donor: list[int]) -> int:
        numbers = {}  # sorted shape numbers of the children -> shape number

        def number(children):
            return numbers.setdefault(tuple(sorted(children)), len(numbers))

        def shapes(parent):
            children = [[] for _ in parent]
            for node, p in enumerate(parent):
                if p >= 0:
                    children[p].append(node)
            shape = [0] * len(parent)

            def visit(node):
                for child in children[node]:
                    visit(child)
                shape[node] = number(shape[child] for child in children[node])

            visit(parent.index(-1))
            return shape, children

        cuttings = set(shapes(donor)[0])
        shape, children = shapes(garden)
        results = set()
        for leaf in range(len(garden)):
            if children[leaf]:
                continue
            for cutting in cuttings:
                node, now = leaf, number([cutting])
                while garden[node] >= 0:
                    up = garden[node]
                    now = number([now] + [shape[c] for c in children[up] if c != node])
                    node = up
                results.add(now)
        return len(results)
