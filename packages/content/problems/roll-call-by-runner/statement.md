Mountain camps are linked in a tree. Every camp knows only the camp above it (its **parent**) and the camps directly below it (its **children**). They talk by runners, who carry short texts. Camp `0` is at the top and has to answer two questions about the whole tree:

- `count`: how many camps are there, camp `0` included?
- `shape`: what does the tree look like? A camp without children is written as its number. Any other camp is its number, then the shapes of its children in brackets, in the order of `children` and separated by commas: `0(1(3,4),2)`. There are no spaces.

Write the class `Camp`, the program that runs in **each** camp. It gets these things when it is made:

- `me`, `parent` (`-1` for camp `0`) and `children`, a list of camp numbers in increasing order;
- `send(to, text)`: sends a runner with any text to the parent or a child. It returns at once; you do not learn whether the runner arrives.
- `remind(minutes)`: makes `wake()` of this camp run once, that many minutes from now (at least 1). Runners who arrive in the same minute come first.
- `report(question, answer)`: only camp `0` may call it, **once** for each question. The answer is a text, also for `count`.

And it has three methods, which are called for you, one at a time:

- `ask(question)`: called only in camp `0`. Somebody wants an answer to `"count"` or `"shape"`. Each question is asked at most once, but the second may come before the first is answered.
- `receive(sender, text)`: a runner has arrived from the parent or a child.
- `wake()`: a reminder is due.

Handling a call takes no time. A runner needs from 1 to 10 minutes, and no camp is more than 50 links below camp `0`.

**On a rough day** runners get lost, and some deliver their text twice. Texts can overtake each other. Of any four texts in a row from one camp to the same neighbour, at least one arrives. Every question must still get its right answer, once.

**On a calm day** every text arrives exactly once. Then the answer must be reported as early as possible, and with as few texts as possible: every camp except camp `0` receives one text and sends one.

**How the tests call it**

You write only `Camp`. The tests make one for every camp and play the runners with a simulated clock. `parents[i]` is the parent of camp `i`, and `minutes[i]` is the time a runner needs between `i` and its parent, in both directions, on a calm day.

- `calm(question)`: one question at minute 0. Returns every report with its minute, then the number of texts sent.
- `rough(questions, seed)`: the questions are asked 3 minutes apart. `seed` decides what happens to the runners. Returns every report, sorted by question.

Each call starts with new camps.

**Constraints**

- `1 <= parents.length <= 2000`, `parents[0] = -1` and `0 <= parents[i] < i` for all others
- A test stops after 300,000 calls of your methods, so do not wake every camp every minute.
- `1 <= minutes[i] <= 10` for `i >= 1`, and `minutes[0] = 0`
