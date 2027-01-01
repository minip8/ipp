**Approaches**
- One table from kind to its outcomes (empty for actions) drives the validation. Everything that depends on a kind is then in two places: this table and the code that evaluates a check.
- Expected for `load`: build new dictionaries on the side, run the four tests in order, and replace the chart in use only at the end. Cycle test: remove nodes with no incoming edges again and again (Kahn). If some nodes are never removed, there is a cycle. A three-colour depth-first search works as well. O(nodes + edges).
- Expected for `handle`: look the order up among the refunded ones, otherwise walk. The walk needs no step limit, because a loaded chart has no cycle and no missing branch.

**How it is built up in an interview**
1. Walk a correct chart and return the trace.
2. Validate. Ask what can be wrong with a chart before showing the list.
3. A customer, or a client with a time-out, sends the request twice.

**Common wrong turns**
- Changing the chart in use while validating, so that a rejected chart leaves the desk half updated.
- Looking for cycles only from `nodes[0]`. The statement asks for the whole chart.
- A depth-first search with only one "visited" mark: two branches that meet again at the same node look like a cycle.
- A depth-first search that never marks nodes as finished: on a ladder where both outcomes lead to the next node it takes 2^n steps.
- Remembering every answer, not only refunds. An order that was closed at 10 minutes late must be walked again at 30.
- Clearing the refunded orders when a new chart is loaded.
- Money in floating point: use `total * percent / 100` in whole numbers.

**Hint ladder**
1. What does your program need to know about a kind, and where would you write that down once?
2. If a chart passes all four tests, what can still go wrong during a walk?
3. Which nodes can certainly not be on a cycle? What is left when you take them away?
4. What must you remember about an order so that a repeated request is harmless?

**Follow-ups**
- The payment is a call to another service, which may time out after paying. Save the decision with a key made from the order number before calling, send the same key on every attempt, and let the payment service ignore a key it has seen. Saving only after the payment leaves a gap in which a crash leads to a second payment.
- Two requests for the same order at the same moment? Claim the order atomically (a unique row in the database) before paying; the loser waits for, or reads, the winner's result.
- Payouts are slow. Answer "refund accepted" at once, put the payment in a queue, and let the client ask for its state.
- The order comes from a status service. Read it once per request and walk with that copy, so that one walk cannot see two different states. Decide what an unreachable service means: escalating is safer than closing.
- The refund should depend on how late the order is. Several `late` checks in a row already do this; a formula in the action is shorter but harder for the support team to read.
- The team wants new checks without a release of your code. Keep a registry from name to function, or a small list of comparisons on order fields; do not run code from the chart.
- Which chart gave this answer? Number the charts and store the number with the trace.
