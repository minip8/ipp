A meal delivery company answers "where is my food?" messages with a flowchart. The support team edits the chart, so your class must check it before using it. Write `SupportDesk`, which starts with no chart.

**`load(nodes, edges)`**

Each node is `[name, kind, value]`, and `nodes[0]` is where every request starts. Names are distinct. A node is a **check**, which has outcomes, or an **action**, which ends the request.

| kind | type | value | meaning |
|---|---|---|---|
| `status` | check | `""` | the outcome is the order's status: `cooking`, `driving` or `delivered` |
| `late` | check | minutes | `yes` if the order is at least that many minutes late, else `no` |
| `total` | check | cents | `yes` if the order cost at least that much, else `no` |
| `refund` | action | percent | pay back that share of the cost, rounded down to a whole cent |
| `escalate` | action | `""` | hand over to a person |
| `close` | action | `""` | end without paying |

Each edge is `[from, outcome, to]`: when node `from` gives `outcome`, go on to node `to`. Return the **first** of these that applies to the chart:

1. `"unknown kind"`: a node's kind is not in the table.
2. `"bad edge"`: an edge names a node that does not exist, leaves an action, or has an outcome that its check cannot give; or two edges have the same `from` and the same `outcome`.
3. `"missing branch"`: a check has no edge for one of its outcomes.
4. `"cycle"`: some path of edges leads from a node back to itself, even if no request can get there.
5. `"ok"`: none of the above.

Only an `"ok"` chart replaces the one in use. After any other answer the desk goes on with the chart it had.

**`handle(order, status, late, total)`**

Walks the chart in use for order number `order` and returns the names of the nodes visited, in order, followed by the result: `"refund X"` with `X` in cents, `"escalate"` or `"close"`.

An order is refunded **at most once**. If this order was refunded before, do not walk the chart: return exactly the list that was returned then, even if the details or the chart have changed. Orders that were only escalated or closed are walked again.

**Example**

```
load([["start", "status", ""], ["slow", "late", "30"], ["wait", "close", ""],
      ["half", "refund", "50"], ["person", "escalate", ""]],
     [["start", "cooking", "slow"], ["start", "driving", "slow"], ["start", "delivered", "person"],
      ["slow", "yes", "half"], ["slow", "no", "wait"]])   -> "ok"
handle(7, "driving", 10, 2501)    -> ["start", "slow", "wait", "close"]
handle(7, "driving", 30, 2501)    -> ["start", "slow", "half", "refund 1250"]
handle(7, "delivered", 45, 2501)  -> ["start", "slow", "half", "refund 1250"]
```

**Constraints**

- `1 <= nodes.length <= 2000`, `0 <= edges.length <= 6000`; at most `20000` nodes and edges in all calls of `load` together
- Names have 1 to 10 lowercase letters and digits. Values are valid for their kind: minutes `0` to `10000`, cents `0` to `10^6`, percent `1` to `100`
- `0 <= order <= 10^9`, `0 <= late <= 10000`, `100 <= total <= 10^6`; `status` is one of the three above
- At most `2000` calls; `handle` is called only when a chart is in use, and returns at most `10^5` strings in total
