import re


class Solution:
    def review(self, rows: list[str], banned: list[str]) -> list[str]:
        phrases = [p.lower() for p in banned]
        ignored = {"llc", "inc", "ltd"}

        def words(text):
            return re.findall(r"[a-z0-9]+", text.lower())

        def complete(name, website, tagline, about):
            return all((name, website, tagline, about))

        def good_length(name, website, tagline, about):
            return 8 <= len(tagline) <= 40

        def clean(name, website, tagline, about):
            texts = (tagline.lower(), about.lower())
            return not any(p in t for p in phrases for t in texts)

        def name_used(name, website, tagline, about):
            wanted = [w for w in words(name) if w not in ignored]
            seen = {*words(website), *words(tagline), *words(about)}
            return 2 * sum(w in seen for w in wanted) >= len(wanted)

        rules = [("blank", complete), ("length", good_length), ("banned", clean), ("name", name_used)]
        result = []
        for row in rows:
            fields = [f.strip(" ") for f in row.split(",")]
            result.append(next((word for word, rule in rules if not rule(*fields)), "ok"))
        return result
