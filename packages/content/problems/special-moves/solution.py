from collections import deque


class MoveDetector:
    LONGEST = 200

    def __init__(self):
        self.root = {}  # sequences backwards; the entry "name" ends a move
        self.recent = deque(maxlen=self.LONGEST)  # newest key first

    def addMove(self, sequence: str, name: str) -> None:
        node = self.root
        for key in reversed(sequence):
            node = node.setdefault(key, {})
        node["name"] = name

    def press(self, key: str) -> list[str]:
        self.recent.appendleft(key)
        done = []
        node = self.root
        for k in self.recent:
            node = node.get(k)
            if node is None:
                break
            if "name" in node:
                done.append(node["name"])
        return done

    def replay(self, keys: str) -> int:
        return sum(len(self.press(key)) for key in keys)
