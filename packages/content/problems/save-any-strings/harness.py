# interview++ test harness for "save-any-strings". Appended after the candidate's code in judged runs.
# The format is the candidate's choice, so the test looks only at the map that comes back. Saving and
# loading use different objects, so that the string has to carry everything.


class SaveAndLoad:
    def saveAndLoad(self, entries):
        saved = Settings().save({key: value for key, value in entries})
        if not isinstance(saved, str):
            raise TypeError(f"save() has to return a str, not {type(saved).__name__}")
        loaded = Settings().load(saved)
        if not isinstance(loaded, dict):
            raise TypeError(f"load() has to return a dict, not {type(loaded).__name__}")
        return [[key, loaded[key]] for key in sorted(loaded)]
