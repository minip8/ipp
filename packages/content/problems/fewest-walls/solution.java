import java.util.*;

class Solution {
    public int fewestWalls(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int[] dist = new int[m * n];
        Arrays.fill(dist, Integer.MAX_VALUE);
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        dist[0] = 0;
        dq.addLast(0);
        int[] dr = {1, -1, 0, 0}, dc = {0, 0, 1, -1};
        while (!dq.isEmpty()) {
            int cell = dq.pollFirst();
            int r = cell / n, c = cell % n, d = dist[cell];
            if (cell == m * n - 1) return d;
            for (int k = 0; k < 4; k++) {
                int nr = r + dr[k], nc = c + dc[k];
                if (nr < 0 || nr >= m || nc < 0 || nc >= n) continue;
                int w = grid[nr][nc], next = nr * n + nc;
                if (d + w < dist[next]) {
                    dist[next] = d + w;
                    if (w == 1) dq.addLast(next);
                    else dq.addFirst(next);
                }
            }
        }
        return dist[m * n - 1];
    }
}
