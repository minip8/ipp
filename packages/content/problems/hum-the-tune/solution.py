class Solution:
    def countPlaces(self, notes: list[int], hum: list[int]) -> int:
        m = len(hum)
        fall = [0] * m  # fall[j]: longest proper prefix of hum[0..j] that is also its suffix
        k = 0
        for j in range(1, m):
            while k and hum[j] != hum[k]:
                k = fall[k - 1]
            if hum[j] == hum[k]:
                k += 1
            fall[j] = k
        places = k = 0
        for before, note in zip(notes, notes[1:]):
            step = (note > before) - (note < before)
            while k and hum[k] != step:
                k = fall[k - 1]
            if hum[k] == step:
                k += 1
            if k == m:
                places += 1
                k = fall[k - 1]
        return places
