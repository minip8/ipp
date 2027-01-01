import java.util.*;

class RuleCache {
    private final int capacity;
    // key -> value, least recently used first
    private final LinkedHashMap<Integer, Integer> entries = new LinkedHashMap<>(16, 0.75f, true);

    public RuleCache(int capacity) {
        this.capacity = capacity;
    }

    public int get(int key) {
        Integer value = entries.get(key);
        return value == null ? -1 : value;
    }

    // Returns the evicted key, or -1.
    public int put(int key, int value) {
        int evicted = -1;
        if (!entries.containsKey(key) && entries.size() == capacity) {
            evicted = entries.keySet().iterator().next();
            entries.remove(evicted);
        }
        entries.put(key, value);
        return evicted;
    }

    public void setRule(String rule) {
    }
}
