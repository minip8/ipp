**Approaches**
- Keep both reports per game and compare them in `same()`: right, but it remembers the whole tournament, and every check starts from the beginning.
- Expected: for every game, a queue of the moves that only one station has said, and which station that is. A message from the station that is ahead (or level) goes to the back of the queue. A message from the other one must equal the front, which is then removed; if it differs, the reports are proven different. A counter of waiting messages answers `waiting()` and `same()`. O(1) per call, and memory for the waiting messages only.

**Why one queue per game is enough**
Two stations cannot both be ahead in the same game: if both had said an unmatched `k`-th move, these two moves would have been compared, and either removed or found to differ.

**Why `false` is never too early or too late**
It is returned when the two stations have different moves at the same place in one game, and nothing said later changes that. Until then, in each game one report is the beginning of the other, so the slower station can still catch up.

**How it is built up in an interview**
1. Two finished lists: split by game and compare.
2. Live messages, and an answer as early as possible.
3. How much has to be remembered? Ask for it in terms of how far one station is behind.

**Common wrong turns**
- Comparing the messages without regard to the game: the stations may mix the games differently.
- Sets or counts of moves instead of queues. They lose the order, and moves repeat.
- Answering `false` because one station is behind: that is only a mismatch if the report ends there.
- Searching the whole queue for the move. Only the front may match.
- Leaving an empty queue in the map for every game ever played: memory then grows with the number of games.
- Removing from the front of a plain array, which costs the length of the queue.

**Hint ladder**
1. Take a single game. Station 0 has said three moves, station 1 none. What do you remember?
2. Station 1 now says a move. What does it have to be?
3. What can you forget after that?

**Follow-ups**
- Three or more stations. (Per game, keep the moves from the slowest station's place on, and a position for each station. The front goes when the slowest has passed it. A station that is silent keeps everything in memory.)
- One station is days behind and memory runs out. (Store a count and a running hash of the waiting moves per game instead. The hashes can be compared whenever the slower station reaches a stored place, so a mismatch is found later and only with high probability.)
- A message is sometimes sent twice, or lost. (Number the messages of each game; without numbers a repeat cannot be told from a repeated move.)
- Each station is heard on its own thread. (A lock per game, or hand the games out to workers by number. `waiting()` over all games then needs care.)
