A warehouse charges freight by product, by destination and by how many units are sent. Work out the freight for one order to `country`, in cents.

Each line of `order` is `"<product> <quantity>"`. A product can be on several lines; its quantities are then added together first.

Each line of `tariff` describes one **band**:

```
"<country> <product> <first> <last> <kind> <cents>"
```

The units of one product in the order are numbered 1, 2, 3 and so on. The band covers the units from number `first` to number `last`, both included. A `last` of `*` means that the band has no upper end. The `kind` says what the band costs:

- `each`: every unit that falls in the band costs `cents`.
- `once`: the band costs `cents` a single time if at least one unit falls in it, no matter how many do.

One product can have bands of both kinds. The bands of one product in one country never overlap, but the lines of the tariff come in any order, and there may be numbers that no band covers.

Return the total for all products. If some unit of the order falls in no band, the order cannot be shipped: return `-1`.

**Example**

```
country = "NO"
order   = ["kettle 12", "rug 3"]
tariff  = ["NO kettle 1 4 each 300",
           "NO kettle 5 10 once 900",
           "NO kettle 11 * each 150",
           "NO rug 1 * each 2000",
           "CH rug 1 * each 3500"]
answer  = 8400
```

| units | band | cents |
|---|---|---|
| kettle 1 to 4 | 300 each | 1200 |
| kettle 5 to 10 | 900 once | 900 |
| kettle 11 and 12 | 150 each | 300 |
| rug 1 to 3 | 2000 each | 6000 |

**Constraints**

- `1 <= order.length <= 2000`, `0 <= tariff.length <= 5000`
- `1 <= quantity <= 10^6`, `1 <= first <= last <= 10^9`, `0 <= cents <= 10^5`
- Countries and products consist of 1 to 12 letters, and upper and lower case differ. Fields are separated by one space.
