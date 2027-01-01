import re


class Solution:
    def crawl(self, start: str, pages: list[list[str]]) -> list[str]:
        links = {page[0]: page[1:] for page in pages}

        def host(address: str) -> str:
            return re.split("[/?#]", address.split("://", 1)[1], maxsplit=1)[0]

        home = host(start)
        start = start.split("#", 1)[0]
        seen = {start}
        waiting = [start]
        opened = []
        while waiting:
            page = waiting.pop()
            if page not in links:
                continue
            opened.append(page)
            for link in links[page]:
                link = link.split("#", 1)[0]
                if link not in seen and host(link) == home:
                    seen.add(link)
                    waiting.append(link)
        return sorted(opened)
