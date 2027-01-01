#include <bits/stdc++.h>
using namespace std;

class StripLab {
    enum State { WAITING, RUNNING, STOPPING, DONE, CANCELLED };
    struct Job {
        string strip;
        vector<string> steps;
        State state = WAITING;
        long long start = 0;
    };
    vector<Job> jobs;
    queue<int> waiting;  // may hold cancelled jobs
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> ends;  // may hold settled jobs
    int idle;

    void startJobs(long long time) {
        while (idle > 0 && !waiting.empty()) {
            int id = waiting.front();
            waiting.pop();
            Job& job = jobs[id];
            if (job.state != WAITING) continue;
            job.state = RUNNING;
            job.start = time;
            ends.push({time + (long long)(job.strip.size() * job.steps.size()), id});
            idle--;
        }
    }

    void develop(Job& job) {
        for (auto& step : job.steps) {
            if (step == "mirror") {
                reverse(job.strip.begin(), job.strip.end());
            } else if (step == "roll") {
                rotate(job.strip.begin(), job.strip.begin() + 1, job.strip.end());
            } else {
                for (char& c : job.strip) c = '9' - (c - '0');
            }
        }
    }

    void advance(long long now) {
        while (!ends.empty() && ends.top().first <= now) {
            auto [time, id] = ends.top();
            ends.pop();
            Job& job = jobs[id];
            if (job.state == RUNNING) {
                develop(job);
                job.state = DONE;
            } else if (job.state == STOPPING) {
                job.state = CANCELLED;
            } else {
                continue;
            }
            idle++;
            startJobs(time);
        }
    }

public:
    StripLab(int workers) : idle(workers) {}

    int submit(int now, string strip, vector<string>& steps) {
        advance(now);
        int id = jobs.size();
        jobs.push_back({strip, steps});
        waiting.push(id);
        startJobs(now);
        return id;
    }

    string status(int now, int id) {
        static const char* names[] = {"waiting", "running", "stopping", "done", "cancelled"};
        advance(now);
        return names[jobs[id].state];
    }

    string result(int now, int id) {
        advance(now);
        return jobs[id].state == DONE ? jobs[id].strip : "";
    }

    bool cancel(int now, int id) {
        advance(now);
        Job& job = jobs[id];
        if (job.state == WAITING) {
            job.state = CANCELLED;
            return true;
        }
        if (job.state != RUNNING) return false;
        long long length = job.strip.size();
        job.state = STOPPING;
        ends.push({job.start + ((now - job.start) / length + 1) * length, id});
        return true;
    }
};
