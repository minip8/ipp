class Node:
    def __init__(self):
        self.literals = {}
        self.placeholder = None
        self.end = None  # (handler, names of the placeholders)


class Router:
    def __init__(self):
        self.root = Node()

    @staticmethod
    def _split(path):
        return path[1:].split("/") if path != "/" else []

    def add(self, pattern: str, handler: str) -> bool:
        node, names = self.root, []
        for part in self._split(pattern):
            if part[0] == "{":
                names.append(part[1:-1])
                if node.placeholder is None:
                    node.placeholder = Node()
                node = node.placeholder
            else:
                node = node.literals.setdefault(part, Node())
        if node.end:
            return False
        node.end = (handler, names)
        return True

    def find(self, path: str) -> list[str]:
        parts, texts = self._split(path), []

        def match(node, at):
            if at == len(parts):
                return node.end
            literal = node.literals.get(parts[at])
            found = literal and match(literal, at + 1)
            if not found and node.placeholder:
                texts.append(parts[at])
                found = match(node.placeholder, at + 1)
                if not found:
                    texts.pop()
            return found

        found = match(self.root, 0)
        if not found:
            return []
        handler, names = found
        return [handler] + [f"{name}={text}" for name, text in zip(names, texts)]
