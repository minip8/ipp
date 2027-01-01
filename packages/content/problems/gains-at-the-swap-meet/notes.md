**Approaches**
- At every `tell`, go over all cards and add up their values: O(cards) per question, more than 10^9 steps in the worst case.
- Expected: one number per card (how many she holds) and one running gain. Buying and selling at the going price changes nobody's wealth at that moment: cash turns into cards of the same value. Only a price change does, by `held * change`. Every line is O(1).
- Also O(1) and fine: cash, count and price per card, with the total value of the cards kept up to date. Any starting price will do, for example 0, because it cancels out.

**Why the starting prices cancel**
Every card that is bought is paid for at the price it has then, so for each card the gain is the sum over its price changes of (number held at that time) * change. No absolute price is left in it.

**Common wrong turns**
- Waiting for missing information instead of trying a starting price on paper and noticing that it drops out.
- Refusing to go below zero cards. Owing cards makes money when the price falls, and the same formula covers it.
- Counting only finished trades. Cards still held count at the going price.
- 32-bit overflow: with 5 * 10^4 purchases and 5 * 10^4 price changes the gain can reach 2.5 * 10^15.
- Using the new count for a price change that came before it: the order of the lines matters.

**Hint ladder**
1. How does the gain change at the moment of a purchase?
2. Which lines change the gain at all, and by how much?
3. What is the least you need to remember per card for that?

**Follow-ups**
- Lines give the new price instead of the change: remember the last price per card. A card that was already traded needs its price at that moment.
- A fee per trade: subtract it from the gain on `in` and `out`.
- Split the gain into what is from cards already sold and what is from cards still held. That needs a rule for which cards are sold first, or an average cost.
- Gain per card, or the card that made the most so far.
- Lines arrive late or out of order. What would you have to keep?
