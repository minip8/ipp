class Solution:
    def linesToRead(self, script: str, initial: str) -> str:
        speaking = []  # names of the open parts, innermost last
        pieces = []
        at = 0
        while at < len(script):
            if script[at] == "<":
                end = script.index(">", at)
                if script[at + 1] == "/":
                    speaking.pop()
                else:
                    speaking.append(script[at + 1:end])
                at = end + 1
            else:
                end = script.find("<", at)
                if end == -1:
                    end = len(script)
                piece = script[at:end].strip(" ")
                if piece and speaking and speaking[-1][0] == initial:
                    pieces.append(piece)
                at = end
        return " ".join(pieces)
