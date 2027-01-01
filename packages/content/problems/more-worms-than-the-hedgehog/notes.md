**Approaches**
- Try every string of steps: up to 4 choices per step and games of dozens of steps. Only good as a check on tiny gardens.
- Expected: breadth-first search over (your square, hedgehog's square, worms left, worms you ate). The hedgehog has no choice, so one of your steps leads to exactly one next state. Keep the entry each state came from and rebuild the string at the end.
- Prepare the hedgehog: one search from each worm gives the steps from every square to it. Its move then depends only on its square and the worms left, and can be stored in a table.

**Why it works**
Breadth-first search meets shorter strings first. If the steps are tried in the order `D`, `L`, `R`, `U`, the states of one length also enter the queue in alphabetical order of their strings, so the first winning end found is the answer. A state met again can be dropped: everything after it is the same, and the earlier string is no worse.

**Size**
225 squares for each animal, 64 sets of worms and up to 7 counts give an upper limit of about 23 million states. Only a small part is ever reached, because the hedgehog's square follows from the time and from when worms went. A game also cannot go on for ever: the hedgehog gets nearer to a worm in every turn.

**Common wrong turns**
- Running to your own nearest worm. Which worm to take first is the whole question.
- Leaving your count out of the state. The worms left do not say who ate the others, and two ways to the same squares with the same worms left can differ in that.
- Leaving out the hedgehog's square. It depends on when worms were eaten, not only on which.
- Letting the hedgehog move after you ate the last worm, or keeping its old target after you ate that worm.
- Straight-line distance for the hedgehog: hedges make the way longer.
- Forgetting that the hedgehog may eat the last worm and you still win.
- Carrying the whole string in every queue entry. It works at this size, but a link to the entry before is cheaper.

**Hint ladder**
1. You have made some steps. What must you know about the garden to go on, without knowing the steps?
2. How many different next positions does one of your steps lead to?
3. Which search finds a shortest string, and in which order must it try the steps to find the alphabetically first one?
4. What can you work out about the hedgehog before the search begins?

**Follow-ups**
- Stop early: once the hedgehog has half of the worms you cannot win, so drop the state.
- The hedgehog plays as well as it can. Then it is a two-player game: search for the best result for both sides. Positions can repeat, so work backwards from the ends of the game or limit its length.
- The hedgehog picks at random among equally near worms. What should be returned now? For example the steps with the best chance of winning, decided turn by turn and no longer a fixed string.
- Thirty worms. The sets of worms no longer fit; talk about heuristics and looking only a few worms ahead.
