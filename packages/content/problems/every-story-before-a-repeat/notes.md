**Approaches**
- Naive: scan all stories on every `tell()`. O(stories) per call.
- Expected with an ordered set: one set for the stories still to come in this round and one for those already told, both ordered by (most votes, title). `tell` moves the first story from one set to the other. `vote` takes the story out of the set it is in and puts it back with its new votes. When the first set is empty, swap the two. O(log stories) per call.
- Expected with heaps: the same two groups, but `vote` cannot take an entry out of the middle of a heap. It pushes a new entry instead, and `tell` skips an entry if the story was told already in this round or if its votes are out of date. When all stories have been told, the second heap becomes the first, and what is left in the old one is thrown away. Every entry is pushed and popped at most once, so the cost is O(log) amortised.

**How it is built up in an interview**
1. Votes never change: sort once and walk through the list again and again.
2. Votes change, and a story may be told again at once: a single heap with lazy deletion.
3. Each story only once per round.

**Common wrong turns**
- A new vote makes a story that was already told come up again in the same round.
- Deciding that the round is over because the first heap is empty. Out-of-date entries may still be in it, and if they are not skipped before that check, an old entry is told. Counting the stories told in this round is safer.
- Votes that go from 5 to 7 and back to 5 leave two entries that both look up to date. Within a round the second one is caught because the story was already told. If a solution only compares votes, it tells the story twice.
- Votes changed for a told story must be used in the next round, not the votes it had when it was told.
- Most votes first but smallest title first: with a max-heap of pairs, equal votes come out in the wrong order.

**Hint ladder**
1. What do you need if votes never change?
2. Into which two groups does a round split the stories?
3. A vote comes in for a story somewhere in the middle of your heap. Do you have to find it?

**Follow-ups**
- Add or remove a story in the middle of a round. (A new one joins the current round. With lazy heaps, mark a removed story. If it was the last one still to come, the round is over.)
- A story told last in one round may be the first of the next. Forbid that. (When a round begins, hold back the story told last for one `tell`, unless it is the only one.)
- Out-of-date entries fill the memory when there are many votes and few calls of `tell`. (Rebuild the heaps from the current votes once they hold more than twice as many entries as there are stories: constant amortised per vote.)
- One list per camp, for millions of camps. (Store only the votes and the round in which each story was last told, and build the heaps when a camp becomes active.)
