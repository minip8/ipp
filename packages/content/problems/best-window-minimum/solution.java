import java.util.*;

class Solution {
    public int bestWindowMinimum(int[] nums, int k) {
        ArrayDeque<Integer> window = new ArrayDeque<>();  // indices; values increase front to back
        int best = -1;
        for (int i = 0; i < nums.length; i++) {
            while (!window.isEmpty() && nums[window.peekLast()] >= nums[i]) window.pollLast();
            window.addLast(i);
            if (window.peekFirst() <= i - k) window.pollFirst();
            if (i >= k - 1) best = Math.max(best, nums[window.peekFirst()]);
        }
        return best;
    }
}
