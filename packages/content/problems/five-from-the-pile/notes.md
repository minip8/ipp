**Approaches**
- Try every choice of five cards, name it, and keep the best. Right, and good enough for seven cards (21 choices), but a full deck has 2,598,960.
- Expected: group the pile by rank and by suit, then test the hands from the strongest down and build the first one that exists. About nine short rules, each a few lines.

**A tidy way to write it**
- Sort the pile by rank from high to low and then by suit. Every list taken from it in order is then already in the written order.
- One helper that finds the best straight in a list of cards serves both straights: call it on each suit for the straight flush and on the whole pile for the straight.
- One helper that returns the first k cards not of the given ranks serves every "other card".

**Common wrong turns**
- Testing for a flush and for a straight separately and calling it a straight flush. The five cards of the straight must share the suit, so look for a straight **inside** each suit.
- Taking the five highest cards of a suit and testing whether they are a straight: `A 9 8 7 6 5` in one suit has its straight flush further down.
- Looking for a full house only as one triple and one exact pair. Two triples make one too, and so does a triple with two pairs: the rule is a rank with at least three cards and another with at least two.
- Three pairs: the card left over may come from the third pair.
- The ace below the `2`: `5 4 3 2 A` is the weakest straight, so it must lose to `6 5 4 3 2`.
- Repeated ranks inside a straight, such as `9 8 8 7 6 5`. Go through distinct ranks.
- Two suits with a flush: compare their five highest cards, not only the first.
- Reading the rank as one character, which breaks on `10`.

**Why taking the best suit for each card is safe in a straight:** if that gave five cards of one suit, the pile would hold a straight flush, which was tested first.

**Hint ladder**
1. Which two groupings of the pile answer most of the questions you need to ask?
2. In which order should you test the hands, so that you can stop at the first that exists?
3. Which steps do several hands have in common?

**Follow-ups**
- Several players share five cards on the table, and each has two of their own. Who wins, and when is the pot split? (Suits no longer break ties: compare the name and the ranks only.)
- Add a joker that can be any card. (With one joker, try each missing card in its place: at most 52 runs.)
- Rank millions of seven-card piles per second. (Number the hands in advance: a table indexed by a hash of the rank counts, and another by the 13-bit set of ranks for flushes.)
- How would you test this? (Against the version that tries every choice, on small piles made from few ranks or few suits so that the rare hands show up.)
