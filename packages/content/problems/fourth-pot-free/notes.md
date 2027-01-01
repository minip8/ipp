**Approaches**
- Expected: keep the prices in a hash map. Count the pots per plant, add up full price and free pots, then apply the percentage to the subtotal. O(pots) per quote.
- The arithmetic is small. What is worth judging is whether the three steps stay apart in the code, whether the limits have names, and whether an unknown plant is noticed before anything is returned.

**Common wrong turns**
- Testing the 8000 cents against the full price instead of the subtotal.
- Counting kinds of plants, or only the pots that are paid for, where the rule asks for all pots.
- Doubling twice when both conditions hold, or using `>=`.
- Making a group of four out of different plants.
- Floating-point money. In Python `round(22.5)` is 22, because it rounds halves to the even number. With whole cents, `(subtotal * percent + 50) // 100` rounds halves up.
- Rounding the total instead of the discount: for 450 cents and 5% the total before rounding is 427.5, which would become 428, and the discount 22.
- Leaving out an unknown plant and quoting the rest.

**Hint ladder**
1. Which numbers do you need to know about the cart before you can decide on the percentage?
2. Does the order of the names in the cart matter? What would be a handier form?
3. How do you round half a cent up without using decimals?

**Follow-ups**
- Add another kind of discount without touching the existing ones. Give every rule the same small interface: it gets the lines of the cart and the adjustments made so far, and returns new adjustments. The quote runs the rules in a fixed order. The order has to be stated somewhere, because the percentage depends on what the earlier rules took off.
- Print a receipt that explains the price. Keep a list of adjustments, each with a label and an amount, rather than one running total. The lines of the cart are never changed.
- There are a million offers, and almost none of them concern a given cart. Index the offers by plant and look up only the plants in the cart; keep the few cart-wide ones in a separate list. An offer over several plants ("any four herbs") is listed under each of them, and must then be applied only once.
- Two offers fit the same pots. Who decides: a fixed priority, or the cheapest result for the customer? The second can become a search over combinations.
- A customer returns one of four ferns. What do they get back? It helps if the receipt says how much each pot really cost.
