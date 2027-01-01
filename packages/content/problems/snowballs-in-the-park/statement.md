Teams play a snowball game in a park. Every team starts at a different place and writes down one order. At the whistle all orders happen **at the same moment**. Each string in `orders` starts with the team and its place, followed by its order:

- `"owls mill hold"`: the owls stay at the mill.
- `"hares ford move mill"`: the hares go from the ford to the mill.
- `"foxes pond help owls"`: the foxes stay at the pond and help the owls, wherever the owls are or go.

Then the round is decided:

1. A team is **under attack** if at least one other team moved to the place where it stayed. It does not matter who won there, or whether the attacker is the team it helps.
2. A team under attack gives no help. It can still receive help.
3. The strength of a team is 1, plus 1 for every team that gives it help.
4. At each place, the team with the greatest strength stays in the game and all others there are out. If two or more teams share the greatest strength, **every** team at that place is out.

Teams that swap places pass each other and do not meet.

Return one string for each team, sorted by team name: the name and the place where it is now, such as `"owls mill"`, or the name and `out`, such as `"hares out"`.

**Example**

```
orders = ["owls mill hold", "hares ford move mill", "foxes pond help owls"]
answer = ["foxes pond", "hares out", "owls mill"]
```

At the mill the owls have strength 2 and the hares have strength 1.

**Constraints**

- `1 <= orders.length <= 10^4`
- Team and place names have 1 to 8 lowercase letters. No place is called `out`. A team and a place may have the same name.
- All team names are different, and so are all starting places.
- A team never moves to the place where it already is. It may move to a place where no team started.
- A team helps one other team, which is always in `orders`.
- The parts of an order are separated by single spaces.
