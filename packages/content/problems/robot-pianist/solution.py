class HandPlan:
    def __init__(self, keys: list[int], span: int):
        self._moves = 0
        self._fingers = []
        start = 0
        low = high = keys[0]
        for i, key in enumerate(keys):
            new_low = key if key < low else low
            new_high = key if key > high else high
            if new_high - new_low >= span:
                self._fingers += [k - low for k in keys[start:i]]
                self._moves += 1
                start = i
                low = high = key
            else:
                low, high = new_low, new_high
        self._fingers += [k - low for k in keys[start:]]

    def moves(self) -> int:
        return self._moves

    def fingers(self) -> list[int]:
        return self._fingers
