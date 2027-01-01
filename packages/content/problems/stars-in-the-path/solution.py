class SoundArchive:
    def __init__(self, paths: list[str]):
        self.paths = paths

    def find(self, pattern: str) -> list[str]:
        # The pattern as a list of tokens, where "**" includes the "/" after it. Each path is read
        # with a "/" at its end. Bit i of `reached` says that tokens 0 to i - 1 can stand for what
        # has been read so far.
        tokens = []
        for segment in pattern.split("/"):
            if segment == "**":
                if tokens[-1:] != ["**"]:
                    tokens.append("**")
                continue
            for c in segment:
                if c != "*" or tokens[-1:] != ["*"]:
                    tokens.append(c)
            tokens.append("/")

        def bits(*wanted):
            return sum(1 << i for i, token in enumerate(tokens) if token in wanted)

        star, deep = bits("*"), bits("**")
        takes = {c: bits(c, "?") for c in set(tokens) - {"/", "?", "*", "**"}}
        anything_else = bits("?")
        slash = bits("/")
        start = 1 | (deep & 1) << 1
        start |= (start & star) << 1
        done = 1 << len(tokens)

        found = []
        for path in self.paths:
            reached = start
            for c in path + "/":
                if c == "/":
                    reached = (reached & slash) << 1 | reached & deep
                    reached |= (reached & deep) << 1  # "**" can end only between two segments
                else:
                    reached = (reached & takes.get(c, anything_else)) << 1 | reached & (star | deep)
                reached |= (reached & star) << 1
                if not reached:
                    break
            if reached & done:
                found.append(path)
        return found
