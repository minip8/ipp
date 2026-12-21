import java.util.*;

class Solution {
    public int countDistinctOrs(int[] nums) {
        Set<Integer> seen = new HashSet<>();
        List<Integer> cur = new ArrayList<>();
        for (int x : nums) {
            List<Integer> next = new ArrayList<>();
            next.add(x);
            for (int v : cur) {
                int w = v | x;
                if (w != next.get(next.size() - 1)) next.add(w);  // increasing chain: dedupe in place
            }
            cur = next;
            seen.addAll(cur);
        }
        return seen.size();
    }
}
