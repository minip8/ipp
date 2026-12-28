class Canvas:
    def __init__(self):
        self.layers = {}
        self.open = {}  # (layer, property) -> [value before, value after]; None means absent
        self.done = []
        self.undone = []

    def _put(self, key, value):
        layer, prop = key
        if value is not None:
            self.layers.setdefault(layer, {})[prop] = value
            return
        props = self.layers[layer]
        del props[prop]
        if not props:
            del self.layers[layer]

    def apply(self, layer: str, property: str, value: int) -> None:
        self.undone.clear()
        key = (layer, property)
        if key in self.open:
            self.open[key][1] = value
        else:
            self.open[key] = [self.layers.get(layer, {}).get(property), value]
        self._put(key, value)

    def commit(self) -> bool:
        if not self.open:
            return False
        self.done.append(self.open)
        self.open = {}
        return True

    def undo(self) -> bool:
        self.commit()
        if not self.done:
            return False
        batch = self.done.pop()
        for key, (before, _) in batch.items():
            self._put(key, before)
        self.undone.append(batch)
        return True

    def redo(self) -> bool:
        if not self.undone:
            return False
        batch = self.undone.pop()
        for key, (_, after) in batch.items():
            self._put(key, after)
        self.done.append(batch)
        return True

    def describe(self, layer: str) -> list[str]:
        return [f"{prop}={value}" for prop, value in sorted(self.layers.get(layer, {}).items())]

    def layerCount(self) -> int:
        return len(self.layers)
