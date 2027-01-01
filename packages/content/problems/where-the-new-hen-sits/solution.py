class Solution:
    def possibleBoxes(self, hens: list[int]) -> list[int]:
        n = len(hens)
        count = [0] * (n + 1)
        for box in hens:
            count[box] += 1

        boxes = []
        shared = False
        lowest = 0
        while count[lowest]:
            if count[lowest] > 1:
                shared = True
            elif lowest < n - 1:  # a hen in the last box cannot move
                boxes.append(lowest)
            lowest += 1
        boxes.append(lowest)
        if shared:
            # Fewer than n boxes are taken, so lowest < n and the search ends at box n at the latest.
            after = lowest + 1
            while count[after]:
                after += 1
            boxes.append(after)
        return boxes
