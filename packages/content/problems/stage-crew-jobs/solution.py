class Solution:
    def printOrder(self, texts: list[str], jobs: list[list[int]]) -> list[int]:
        seen = set()
        sheet = []
        for i in sorted(range(len(jobs)), key=lambda i: jobs[i][5]):
            done, due, _, person, _, _ = jobs[i]
            if not done and person == -1 and (texts[i], due) not in seen:
                seen.add((texts[i], due))
                sheet.append(i)

        def key(i):
            _, due, _, _, urgent, created = jobs[i]
            return (due == -1, due, -urgent, created)

        sheet.sort(key=key)
        early = {i: [] for i in sheet}  # parts printed before the job, in order
        late = {i: [] for i in sheet}
        top = []
        for i in sheet:
            due, parent = jobs[i][1], jobs[i][2]
            if parent not in early:
                top.append(i)
            elif due != -1 and (jobs[parent][1] == -1 or due < jobs[parent][1]):
                early[parent].append(i)
            else:
                late[parent].append(i)

        order = []

        def print_block(i):
            for part in early[i]:
                print_block(part)
            order.append(i)
            for part in late[i]:
                print_block(part)

        for i in top:
            print_block(i)
        return order
