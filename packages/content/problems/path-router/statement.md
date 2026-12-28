A web server chooses the code to run by the path of the request. Build the table that does this.

A path is `/` followed by segments with a `/` between them, such as `/shops/12/menu`. The path `/` has no segments. In a pattern, a segment is either a **literal**, such as `shops`, or a **placeholder**, such as `{shop}`, which stands for exactly one segment of any text.

- `Router()` starts with no patterns.
- `add(pattern, handler)` registers a pattern and returns `true`. If a pattern that differs only in the **names** of its placeholders is already registered, it returns `false` and changes nothing.
- `find(path)` returns the handler of the matching pattern, followed by one `"name=text"` for each placeholder, from left to right. It returns an empty list if no pattern matches.

If several patterns match, compare them segment by segment from the left. At the first segment where one has a literal and the other a placeholder, the one with the **literal** wins.

**Example**

```
add("/shops/{shop}", "showShop")            -> true
add("/shops/new", "newShop")                -> true
add("/shops/{id}", "other")                 -> false
add("/shops/{shop}/menu/{dish}", "dish")    -> true
find("/shops/12")                           -> ["showShop", "shop=12"]
find("/shops/new")                          -> ["newShop"]
find("/shops/new/menu/soup")                -> ["dish", "shop=new", "dish=soup"]
find("/shops")                              -> []
```

**Constraints**

- Paths and patterns have at most 200 characters and 20 segments; no segment is empty, and only `/` itself ends with `/`
- Literals and the segments of a request are lowercase letters and digits; the names of placeholders are lowercase letters and differ within a pattern
- At most `10^4` patterns and `10^5` calls. Do not compare a request with every pattern.
