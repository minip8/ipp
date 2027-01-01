**What is being tested**
Turning a page of rules into one sort key, and naming things so that the code reads like the rules. Speed is not an issue.

**Approach**
- Give every hand a key, such that a better hand has a larger key and equal hands have equal keys. Then take the largest key and return every index that has it.
- Count the ranks (2 to 14). Sort the different ranks by count, then by rank, both from high to low. This one list settles every tie: `9 9 4 4 K` becomes `9, 4, K`, and `K K K 2 2` becomes `K, 2`.
- The sorted counts give the kind: `4,1` four, `3,2` full house, `3,1,1` three, `2,2,1` two pairs, `2,1,1,1` one pair. With five different ranks, check for a straight and a flush.
- A straight is five different ranks with highest minus lowest equal to 4, or exactly `A 5 4 3 2`. In the second case replace the key by `5, 4, 3, 2, 1`.
- The key is the kind, then the list. Lists and vectors compare element by element, which is the rule in the statement.

**Common wrong turns**
- Sorting the cards by rank only: with `9 9 4 4 K` the king is then compared first.
- Treating `A 2 3 4 5` as ace-high. It is the lowest straight, and the lowest straight flush.
- Counting the ace as 1 everywhere, or allowing `Q K A 2 3`.
- Highest minus lowest is 4 without checking that the ranks are different: `5 5 7 8 9` is not a straight.
- Comparing ranks as characters: `T`, `J`, `Q`, `K`, `A` are not in alphabetical order.
- Keeping only one best hand, or adding a tied hand but not clearing the list when a better one comes.
- Comparing hands with a long chain of ifs per kind. It can be right, but it is hard to check. Ask for one rule that covers all kinds.

**Hint ladder**
1. How would you explain to a friend which of two hands with two pairs wins?
2. In which order would you write down the ranks of a hand, so that comparing from left to right is always right?
3. What do the counts of the ranks tell you about the kind of hand?
4. Which hands does the list of ranks alone get wrong?

**Follow-ups**
- Seven cards, of which the best five count. Try all 21 choices and take the largest key. When is that too slow, and what would you do for millions of hands? (Tables indexed by rank counts and by suit masks.)
- Model it with classes: card, hand, deck, player. Where does the comparison belong? How do you test a shuffled deal? (Pass in the random source, or the deck.)
- Two players with three cards each. The list of kinds changes, and so does their order: with three cards, a straight is rarer than a flush (720 hands against 1,096), and three of a kind is rarer than both (52). Which parts of the code should depend on the number of cards?
- Jokers that stand for any card. Try every replacement, or reason about the counts: the joker usually joins the largest group, but a straight or a flush may be better.
- Check the input: wrong characters, a repeated card, a hand with four cards.
