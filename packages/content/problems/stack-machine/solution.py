class Solution:
    def run(self, program: str) -> int:
        LIMIT = (1 << 20) - 1
        stack: list[int] = []
        for word in program.split(" "):
            if word == "POP":
                if not stack:
                    return -1
                stack.pop()
                continue
            if word == "DUP":
                if not stack:
                    return -1
                value = stack[-1]
            elif word in ("+", "-"):
                if len(stack) < 2:
                    return -1
                a = stack.pop()
                b = stack.pop()
                value = a + b if word == "+" else a - b
            else:
                value = int(word)
            if not 0 <= value <= LIMIT:
                return -1
            stack.append(value)
        return stack[-1] if stack else -1
