#include <bits/stdc++.h>
using namespace std;

// The tests pass their own Disk. Leave this as it is.
struct Disk {
    virtual ~Disk() = default;
    virtual string read(const string& name) = 0;  // "" if there is no such file
    virtual void append(const string& name, const string& bytes) = 0;
    virtual void sync(const string& name) = 0;
    virtual void rename(const string& oldName, const string& newName) = 0;
    virtual void remove(const string& name) = 0;
};

class Store {
public:
    explicit Store(Disk& disk) {
    }

    void put(const string& key, const string& value) {
    }

    void erase(const string& key) {
    }

    // The value, or "" if there is no such key.
    string get(const string& key) {
        return "";
    }
};
