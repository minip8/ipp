class Solution:
    def overlay(self, base: list[list[int]], patch: list[list[int]]) -> list[list[int]]:
        def root_of(tree):
            is_child = [False] * len(tree)
            for row in tree:
                for child in row[2:]:
                    is_child[child] = True
            return is_child.index(False)

        roots = root_of(base), root_of(patch)
        if base[roots[0]][0] != patch[roots[1]][0]:
            return []
        out = []
        todo = [roots]  # rows of one result node, None if absent
        while todo:
            b, p = todo.pop()
            out.append((base[b] if p is None else patch[p])[:2])
            if p is None:
                children = [(c, None) for c in base[b][2:]]
            elif b is None:
                children = [(None, c) for c in patch[p][2:]]
            else:
                by_key = {patch[c][0]: c for c in patch[p][2:]}
                children = [(c, by_key.pop(base[c][0], None)) for c in base[b][2:]]
                children += [(None, c) for c in by_key.values()]
            todo += reversed(children)
        return out
