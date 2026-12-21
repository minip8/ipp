import java.util.*;

class Solution {
    public int timeToInformAll(int[] manager, int[] informTime) {
        int n = manager.length, head = 0;
        List<List<Integer>> children = new ArrayList<>();
        for (int i = 0; i < n; i++) children.add(new ArrayList<>());
        for (int i = 0; i < n; i++) {
            if (manager[i] == -1) head = i;
            else children.get(manager[i]).add(i);
        }
        int best = 0;
        int[] nodes = new int[n], times = new int[n];
        int top = 0;
        nodes[top] = head;
        times[top++] = 0;
        while (top > 0) {
            int node = nodes[--top], t = times[top];
            best = Math.max(best, t);
            for (int child : children.get(node)) {
                nodes[top] = child;
                times[top++] = t + informTime[node];
            }
        }
        return best;
    }
}
