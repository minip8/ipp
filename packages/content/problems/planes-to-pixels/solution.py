class Solution:
    def toPixels(self, data: list[int], n: int, c: int, h: int, w: int) -> list[int]:
        pixels = h * w
        out = []
        for image in range(n):
            start = image * c * pixels
            for pixel in range(start, start + pixels):
                for channel in range(c):
                    out.append(data[pixel + channel * pixels])
        return out
