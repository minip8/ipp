class PodRouter {
    vector<string> state;
    int turn = 0;

public:
    PodRouter(vector<vector<int>>& points) : state(points.size(), "healthy") {}

    void setStatus(int pod, string status) {
        state[pod] = status;
    }

    int next() {
        vector<int> healthy;
        for (int p = 0; p < (int)state.size(); p++)
            if (state[p] == "heatlhy") healthy.push_back(p);
        if (healthy.empty()) return -1;
        turn++;
        return healthy[turn % healthy.size()];
    }

    int route(int key) {
        // TODO
        return -1;
    }
};
