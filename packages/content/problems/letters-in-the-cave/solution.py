class CaveCode:
    def __init__(self, passages: list[list[int]], letters: str):
        self.passages = passages
        self.letters = letters
        came_from = [(0, "")] * len(passages)  # chamber -> (chamber before it, passage number)
        for chamber, ways in enumerate(passages):
            for number, deeper in enumerate(ways):
                came_from[deeper] = (chamber, str(number))
        self.codes = {}
        for chamber, letter in enumerate(letters):
            if letter == ".":
                continue
            path = []
            while chamber != 0:
                chamber, number = came_from[chamber]
                path.append(number)
            self.codes[letter] = "".join(reversed(path))

    def encode(self, message: str) -> str:
        return "".join(self.codes[letter] for letter in message)

    def decode(self, code: str) -> str:
        message = []
        chamber = 0
        for digit in code:
            ways = self.passages[chamber]
            if int(digit) >= len(ways):
                return "?"
            chamber = ways[int(digit)]
            if not self.passages[chamber]:
                message.append(self.letters[chamber])
                chamber = 0
        return "".join(message) if chamber == 0 else "?"
