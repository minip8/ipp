class Solution:
    def gains(self, log: list[str]) -> list[int]:
        held = {}
        gain = 0
        told = []
        for line in log:
            if line == "tell":
                told.append(gain)
                continue
            what, card, number = line.split()
            number = int(number)
            if what == "shift":
                # A trade at the going price swaps equal values, so only this changes the gain.
                gain += held.get(card, 0) * number
            else:
                held[card] = held.get(card, 0) + (number if what == "in" else -number)
        return told
