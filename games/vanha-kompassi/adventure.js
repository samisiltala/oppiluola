(() => {
  "use strict";

  const KEY = "vanha-kompassi-adventure-v1";
  const DEFAULT_STATE = {
    active: false,
    stage: "directions",
    completed: []
  };

  function read() {
    try {
      const value = JSON.parse(window.localStorage.getItem(KEY) || "null");
      if (!value || value.version !== 1 || typeof value.active !== "boolean" ||
          typeof value.stage !== "string" || !Array.isArray(value.completed)) {
        return { ...DEFAULT_STATE, completed: [] };
      }
      return {
        active: value.active,
        stage: value.stage,
        completed: value.completed.filter((item) => typeof item === "string")
      };
    } catch (error) {
      return { ...DEFAULT_STATE, completed: [] };
    }
  }

  function write(state) {
    const safe = {
      version: 1,
      active: Boolean(state.active),
      stage: String(state.stage || DEFAULT_STATE.stage),
      completed: [...new Set(state.completed || [])]
    };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(safe));
      return true;
    } catch (error) {
      return false;
    }
  }

  window.VanhaKompassiAdventure = Object.freeze({
    key: KEY,
    getState: read,
    begin() {
      return write({ active: true, stage: "directions", completed: [] });
    },
    setStage(stage) {
      const state = read();
      if (!state.active) return false;
      state.stage = stage;
      return write(state);
    },
    complete(task) {
      const state = read();
      if (!state.active) return false;
      if (!state.completed.includes(task)) state.completed.push(task);
      return write(state);
    },
    isComplete(task) {
      return read().completed.includes(task);
    },
    end() {
      const state = read();
      state.active = false;
      return write(state);
    },
    clear() {
      try {
        window.localStorage.removeItem(KEY);
        return true;
      } catch (error) {
        return false;
      }
    }
  });
})();