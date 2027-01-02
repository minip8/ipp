When somebody opens the app of a swimming club, the first screen needs data from three services, and each of them is sometimes slow or broken:

| service | key | fields that you need | |
|---|---|---|---|
| `member` | the login | `id`, `name` | required |
| `card` | the member's `id` | `last4` | optional |
| `pool` | the member's `id` | `title` | optional |

Implement `startScreen(login, net)`. It looks up the member first. Once the `id` is known, it asks `card` and `pool` **at the same time**, and it returns the screen as soon as both are settled.

**A lookup** of one service takes up to 3 tries:

- A try fails if the status is from `500` to `599`, or if no reply has come 200 ms after the request was sent. A reply that comes later than that is ignored.
- When a try fails, send the next one at once. When the third fails, the lookup has failed.
- Status `200` brings the fields. Status `404` means that the service has no such entry. Both end the lookup, without another try.

**The screen** is a map from names to texts, with exactly these entries:

- `name`: the member's name
- `card`: the field `last4`, or `none` after a `404`, or `unavailable` if the lookup failed
- `pool`: the field `title`, or `none`, or `unavailable`, in the same way

The services also send internal fields, which must not get out. If there is no member, return a map with the single entry `error`: `unknown member` after a `404`, `try again later` if the lookup failed.

**The network** is simulated, without threads or real time. The object `net` has three methods:

- `now()` returns the time in ms. The clock starts at 0 and moves only inside `receive`.
- `send(service, key)` sends a request and returns at once. It returns the **ticket** of this request, a number that no other request has.
- `receive(until)` waits for the next reply to any request, but not longer than until the time `until`. It returns the reply with its ticket, status and fields, or `None` (C++: `nullopt`) if the time is up. Every reply is handed out once, in the order in which they come in.

**How the tests call it**

`replies` has one line for each request that is answered: `service delay status field=value ...`. The first request to a service gets the first line of that service, the next request the next line, and so on. If no line is left, the request is never answered. The result lists the entries of your screen in string order, then the time at which you returned it, and all requests with their keys and times.

**Example**

```
login   = "ada7"
replies = ["member 40 200 id=17 name=Ada risk=3",
           "card 500 200 last4=1111", "card 30 503", "card 20 200 last4=4410 token=x9",
           "pool 60 404"]
result  = ["card=4410", "name=Ada", "pool=none", "ready at 290",
           "member(ada7) at 0", "card(17) at 40", "pool(17) at 40", "card(17) at 240", "card(17) at 270"]
```

The first `card` request gets no reply in time and fails at 240. The second fails at 270, and the third is answered at 290.

**Constraints**

- No reply takes exactly 200 ms. Other delays are from `1` to `10^4` ms.
- Every status is `200`, `404` or from `500` to `599`. A reply with status `200` has all the fields that you need.
