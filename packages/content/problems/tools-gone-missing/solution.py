class Solution:
    def missingTools(self, reports: list[list[int]]) -> list[list[int]]:
        next_report = {}  # van -> day of the report after the current one
        seen = set()
        missing = []
        # Newest day first, so the first sighting met is a tool's last.
        for day, van, *tools in sorted(reports, key=lambda r: -r[0]):
            later = next_report.get(van)
            for tool in tools:
                if tool not in seen:
                    seen.add(tool)
                    if later is not None:
                        missing.append([tool, van, later])
            next_report[van] = day
        missing.sort()
        return missing
