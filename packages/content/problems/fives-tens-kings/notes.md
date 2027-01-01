**What is being tested**
No algorithm: modelling, one place for each rule, and code that survives the next requirement. Hands have at most 13 cards, so scanning them is fine.

**A good shape**
- A card with a suit and a rank that compare as numbers, parsed once. In C++ or Java expect enums or a small struct rather than string positions spread through the code.
- State: four sorted hands, the cards of the current trick, who led it (or whose turn it is), the points.
- One `allowed(player, card)` used by both `play` and `autoPlay`, and one private "put this card down" step that also closes the trick. `autoPlay` then only chooses a card.

**How it is built up in an interview**
1. Cards, deck, deal, sorted hands.
2. Tricks: following suit, who wins, who leads next.
3. Points and the winner. Then tidy up: enums, names, tests.

**Common wrong turns**
- Comparing ranks as characters: `'A' < 'K'` and `'T' > 'Q'`.
- Letting the highest card of any suit win. Only the led suit counts, so a discarded ace loses to a led two.
- Changing something before a card is rejected.
- Starting the next trick at the player after the last one instead of at the winner.
- Giving the points to whoever played the five, ten or king instead of to the winner of the trick.
- Reading the led suit when no card is on the table.

**Hint ladder**
1. What do you need to remember between two calls?
2. Which cards may this player put down now? Can one function answer that for both methods?
3. What has to happen right after the fourth card?

**Follow-ups**
- Add the shuffle. Pass the random source in so that a test can repeat a game, and use Fisher-Yates: swap position `i` with a random position from `0..i`, for `i` from the last down to 1. Swapping every position with any of the 52 gives `52^52` equally likely paths, which `52!` does not divide, so the result cannot be uniform.
- Players with different strategies: an interface that gets the hand and the trick and returns a card. The table still checks the card.
- A trump suit: the highest trump wins if there is one, otherwise the rule as before. What changes? (Only the comparison.)
- Which tests would you write first? With a full deck the points always add up to 100 at the end: four fives, tens and kings.
- Poker instead: rank five-card hands. Which classes can stay?
