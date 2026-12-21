import java.util.*;

class Solution {
    public int[] schedule(int[] release, int[] duration, int[][] dependencies) {
        int n = release.length;
        int[] waitingOn = new int[n];
        List<List<Integer>> dependents = new ArrayList<>();
        for (int i = 0; i < n; i++) dependents.add(new ArrayList<>());
        for (int[] d : dependencies) {
            waitingOn[d[0]]++;
            dependents.get(d[1]).add(d[0]);
        }
        PriorityQueue<Integer> available = new PriorityQueue<>(
            (x, y) -> release[x] != release[y] ? Integer.compare(release[x], release[y]) : Integer.compare(x, y));
        for (int i = 0; i < n; i++)
            if (waitingOn[i] == 0) available.add(i);
        long time = 0;
        int[] order = new int[n];
        int k = 0;
        while (!available.isEmpty()) {
            int i = available.poll();
            time = Math.max(time, release[i]) + duration[i];
            order[k++] = i;
            for (int a : dependents.get(i))
                if (--waitingOn[a] == 0) available.add(a);
        }
        return k == n ? order : new int[0];
    }
}
