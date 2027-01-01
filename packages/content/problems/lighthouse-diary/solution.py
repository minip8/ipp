class Solution:
    def search(self, lines: list[str], text: str, anyCase: bool, wholeLine: bool, leaveOut: bool) -> list[str]:
        if anyCase:
            text = text.lower()

        def matches(line: str) -> bool:
            if anyCase:
                line = line.lower()
            return line == text if wholeLine else text in line

        return [line for line in lines if matches(line) != leaveOut]
