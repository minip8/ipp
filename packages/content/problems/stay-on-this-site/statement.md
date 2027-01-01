A search tool indexes one website. It opens the address `start`, then every link on that page, then every link on those pages, and so on, but it never opens an address on another host.

An address looks like `scheme://host/path?query#fragment`:

- The scheme is `http` or `https`.
- The **host** runs from after `://` to the next `/`, `?` or `#`, or to the end of the address. Two hosts are the same only if they are equal as strings, so `shop.fern.org` is not `fern.org`. The scheme does not matter.
- The path, the query and the fragment may each be missing.
- The **fragment**, from the first `#` to the end, only names a spot on a page. Remove it from every address, including `start`. After that, two addresses are the same page only if they are equal as strings.

`pages[i] = [address, link, link, ...]` is a page that exists, followed by the links on it. An address that is not listed in `pages` is a broken link: opening it gives nothing, and it does not belong in the answer.

Return the addresses of all pages that the tool opens, without fragments, each once, in increasing string order (by character code).

**Example**

```
start  = "http://fern.org/#top"
pages  = [["http://fern.org/", "http://fern.org/soil#ph", "http://moss.net/", "http://fern.org/old"],
          ["http://fern.org/soil", "http://fern.org/#news", "https://fern.org/pots"],
          ["https://fern.org/pots"],
          ["http://moss.net/", "http://fern.org/hidden"],
          ["http://fern.org/hidden"]]
answer = ["http://fern.org/", "http://fern.org/soil", "https://fern.org/pots"]
```

`http://fern.org/old` is a broken link. `http://fern.org/hidden` is linked only from another host, which the tool never opens.

**Constraints**

- `0 <= pages.length <= 2000`, with at most `10^4` links in total
- Every address, in `start`, `pages` and the links, has at most `100` characters, all of them lowercase letters, digits or `. - _ / : ? # = &`, and a non-empty host without a `:`.
- The first entries of the pages are different from each other and have no fragment.
