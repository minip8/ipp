class Solution:
    def mostClaps(self, lane: str) -> int:
        claps = penguins = 0
        before = "."
        for square in lane:
            if square == "P":
                penguins += 1
            else:
                claps += penguins  # each penguin so far crosses this square
                if before == "P":
                    claps += penguins  # and crosses the run in a slide of its own
            before = square
        return claps
