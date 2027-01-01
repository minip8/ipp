class Solution:
    def mostPairs(self, tulips: str) -> int:
        red = yellow = -1  # most pairs in a row that ends in this colour; the first tulip makes it 0
        for t in tulips:
            if t == "R":
                red = max(red + 1, yellow)
            else:
                yellow = max(yellow + 1, red)
        return max(red, yellow)
