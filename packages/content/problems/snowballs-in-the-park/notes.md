**Approaches**
- For every team, scan all others for attackers and helpers: right, O(n^2).
- Expected: separate passes with hash maps. (1) Read the orders and fix where every team ends up. (2) Collect the places that someone moved to. (3) Each helper whose place is not in that set adds 1 to the team it helps. (4) Group the teams by final place, find the greatest strength and how many have it. (5) Output by name. O(n) plus the sort.

**Why the passes cannot be mixed**
- Whether help counts depends on moves that may come later in the input. All moves must be known before any help is counted, and all help before any place is decided.
- One round of cancelling is enough: an attack cancels help even if the attacker loses, so strengths never change who is under attack.

**Common wrong turns**
- Cancelling help only when the attacker wins. That makes strengths depend on each other.
- Cancelling the help that a team under attack receives. Only the help it gives is lost.
- Treating any two equal strengths as a tie. With strengths 3, 2 and 2, the team with 3 stays.
- On a tie, removing only the tied teams. The weaker ones at that place are out too.
- Looking for the words `move` or `help` anywhere in the string. A team may be called `move`; go by position.
- Letting teams that swap places fight.

**Hint ladder**
1. What do you need to know before you can say whether one team's help counts?
2. Can the strengths change who is under attack?
3. Once every strength is known, what do you need to keep for each place?

**Follow-ups**
- Help is lost only if the attacker wins. What goes wrong? (Who wins depends on help, and help on who wins. Teams can depend on each other in a circle, and then the rules need an extra decision.)
- Teams that swap places meet halfway and fight. How do you find such pairs? (Key every move by its start and destination, and look up the reverse.)
- Play several rounds, with teams that are out removed. What should happen to an order that helps a team that is no longer there?
- Orders come from players and can be malformed. What do you check, and what do you report?
