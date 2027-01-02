The editor holds a small trading system: a `Client` turns calls into text messages, and a `Server` carries them out and replies. Clients can **add** and **cancel** orders. Traders also want to **modify** an order, so that they need not cancel it and add a new one. Add that, through all layers and in the style of the code that is there.

**The message**

```
M|client|order id|price|quantity        for example   M|ann|3|1050|20
```

A text with another number of fields, or with a field that should be a number and is not, gets the reply `NO|bad message`, as for the other messages.

**The server** changes the price and the quantity of the order to the new values and replies `OK`. Client, order id, symbol and side stay as they are. If one of these holds, it changes nothing and replies with the first that applies:

| reply | when |
|---|---|
| `NO\|unknown order` | this client has no such order now; it may never have existed, or be cancelled, or belong to another client |
| `NO\|bad price` | the price is not positive |
| `NO\|bad quantity` | the quantity is not positive |

Orders at the same price are served in the order of their arrival. A modified order **keeps its place** if its price is unchanged and its quantity has not grown. Otherwise it goes behind all orders that are at its price.

**The client** gets `modify(orderId, price, quantity)`. It always sends the message, because the server decides, and returns `true` if the reply is `OK`. Like `add` and `cancel` it keeps its own list of open orders, `open`, in step: after `OK` the order has the new values; after `NO|unknown order` the client forgets the order, as in `cancel`; after any other reply nothing changes.

**How the tests call it**

The tests connect one `Client` for each of `names` with one `Server`.

- `add`, `cancel` and `modify` call the method of client number `client`, from 0.
- `raw(text)` gives a text straight to the server and returns the reply. `halt(symbol)` calls the server's `halt`.
- `traffic()` returns all messages that clients have sent since the last `traffic()`, each with its reply.
- `book(symbol, side)` and `volume(symbol, side, price)` show what the server holds, and `open(client)` what the client believes.

**Constraints**

- At most 10 clients and 1,000 calls in a test
- Names and symbols consist of letters. Prices and quantities are between `-10^6` and `10^6`.
- `raw` is not used to add, change or cancel an order behind a client's back.
