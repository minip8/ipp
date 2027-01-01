class Settings:
    def save(self, settings: dict[str, str]) -> str:
        return "".join(f"{len(s)}:{s}" for entry in settings.items() for s in entry)

    def load(self, saved: str) -> dict[str, str]:
        strings = []
        at = 0
        while at < len(saved):
            colon = saved.index(":", at)
            at = colon + 1 + int(saved[at:colon])
            strings.append(saved[colon + 1:at])
        return dict(zip(strings[::2], strings[1::2]))
