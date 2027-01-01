#include <bits/stdc++.h>
using namespace std;

class Farm {
    vector<vector<int>> next;

    vector<int> distances(int source) {
        vector<int> dist(next.size(), -1);
        dist[source] = 0;
        queue<int> todo;
        todo.push(source);
        while (!todo.empty()) {
            int gate = todo.front();
            todo.pop();
            for (int other : next[gate]) {
                if (dist[other] >= 0) continue;
                dist[other] = dist[gate] + 1;
                todo.push(other);
            }
        }
        return dist;
    }

public:
    Farm(int n, vector<vector<int>>& tracks) : next(n) {
        for (auto& t : tracks) {
            next[t[0]].push_back(t[1]);
            next[t[1]].push_back(t[0]);
        }
    }

    int steps(int start, int home) { return distances(start)[home]; }

    vector<int> onTheWay(int start, int home) {
        vector<int> before = distances(start), after = distances(home), gates;
        if (before[home] < 0) return gates;
        for (int g = 0; g < (int)next.size(); g++)  // unreachable gates have -1 twice, which is never a route length
            if (before[g] + after[g] == before[home]) gates.push_back(g);
        return gates;
    }

    bool safe(int hen, int fox, int home) {
        vector<int> dist = distances(home);
        return dist[hen] >= 0 && (dist[fox] < 0 || dist[hen] < dist[fox]);
    }
};
