class Templates:
    def __init__(self):
        self.values = {}

    def set(self, name: str, value: str) -> None:
        self.values[name] = value

    def expand(self, text: str) -> str:
        done, active = {}, set()

        def run(text):
            """The expansion of text, or None on a cycle."""
            out, i = [], 0
            while i < len(text):
                start = text.find("%", i)
                close = text.find("%", start + 1) if start >= 0 else -1
                if close < 0:
                    out.append(text[i:])
                    break
                out.append(text[i:start])
                name, i = text[start + 1 : close], close + 1
                if not name:
                    out.append("%")
                elif name not in self.values:
                    out.append(f"%{name}%")
                else:
                    if name not in done:
                        if name in active:
                            return None
                        active.add(name)
                        value = run(self.values[name])
                        if value is None:
                            return None
                        active.discard(name)
                        done[name] = value
                    out.append(done[name])
            return "".join(out)

        result = run(text)
        return "<cycle>" if result is None else result
