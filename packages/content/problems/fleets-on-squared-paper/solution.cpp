#include <bits/stdc++.h>
using namespace std;

class PaperFleets {
    static constexpr int WATER = -1, HIT = -2;

    struct Sheet {
        vector<vector<int>> shipAt;  // ship number, WATER or HIT
        vector<int> left;            // per ship: squares not hit yet
        int afloat = 0;
    };

    int size;
    Sheet sheets[2];
    int turn = 0;
    int wonBy = -1;
    bool started = false;

public:
    PaperFleets(int size) : size(size) {
        for (Sheet& s : sheets) s.shipAt.assign(size, vector<int>(size, WATER));
    }

    bool place(int player, int row, int col, int length, bool down) {
        if (started) return false;
        int dr = down ? 1 : 0, dc = down ? 0 : 1;
        if (row < 0 || col < 0 || row + dr * (length - 1) >= size || col + dc * (length - 1) >= size) return false;
        Sheet& sheet = sheets[player];
        for (int i = 0; i < length; i++)
            if (sheet.shipAt[row + dr * i][col + dc * i] != WATER) return false;
        for (int i = 0; i < length; i++) sheet.shipAt[row + dr * i][col + dc * i] = (int)sheet.left.size();
        sheet.left.push_back(length);
        sheet.afloat++;
        return true;
    }

    string fire(int row, int col) {
        if (wonBy != -1) return "over";
        if (sheets[0].left.empty() || sheets[1].left.empty()) return "wait";
        if (row < 0 || col < 0 || row >= size || col >= size) return "off";
        started = true;
        int shooter = turn;
        turn = 1 - turn;
        Sheet& target = sheets[turn];
        int ship = target.shipAt[row][col];
        if (ship == WATER) return "miss";
        if (ship == HIT) return "again";
        target.shipAt[row][col] = HIT;
        if (--target.left[ship] > 0) return "hit " + to_string(ship);
        if (--target.afloat == 0) wonBy = shooter;
        return "sunk " + to_string(ship);
    }

    int winner() { return wonBy; }
};
