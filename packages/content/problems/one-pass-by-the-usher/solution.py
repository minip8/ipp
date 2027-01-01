class Solution:
    def possibleCounts(self, seats: str) -> int:
        gain = loss = 0  # best over all stretches, the empty one included
        gain_here = loss_here = 0  # best over stretches that end at this seat, or empty
        for seat in seats:
            change = 1 if seat == "D" else -1
            gain_here = max(0, gain_here + change)
            loss_here = max(0, loss_here - change)
            gain = max(gain, gain_here)
            loss = max(loss, loss_here)
        return gain + loss + 1
