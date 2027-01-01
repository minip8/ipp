class Solution:
    def readQuery(self, text: str) -> list[list[str]]:
        n = len(text)
        pos = 0

        def typed(raw: str) -> str:
            if raw in ("true", "false"):
                return "b:" + raw
            digits = raw[1:] if raw.startswith("-") else raw
            if raw == "0" or (digits.isdigit() and digits[0] != "0"):
                return "i:" + raw
            return "s:" + raw

        def item() -> str:
            nonlocal pos
            if pos < n and text[pos] == '"':
                chars = []
                pos += 1
                while text[pos] != '"':
                    if text[pos] == "\\":
                        pos += 1
                    chars.append(text[pos])
                    pos += 1
                pos += 1
                return "s:" + "".join(chars)
            start = pos
            while pos < n and text[pos] not in "&,]":
                pos += 1
            return typed(text[start:pos])

        values = {}  # key -> values; a dict keeps the order of insertion
        while pos < n:
            if text[pos] == "!":
                end = text.find("&", pos)
                if end < 0:
                    end = n
                values.setdefault(text[pos + 1:end], []).append("b:true")
                pos = end
            else:
                end = text.index("=", pos)
                found = values.setdefault(text[pos:end], [])
                pos = end + 1
                if pos < n and text[pos] == "[":
                    pos += 1
                    if text[pos] != "]":
                        found.append(item())
                        while text[pos] == ",":
                            pos += 1
                            found.append(item())
                    pos += 1  # the closing bracket
                else:
                    found.append(item())
            pos += 1  # the '&', or past the end
        return [[key, *found] for key, found in values.items()]
