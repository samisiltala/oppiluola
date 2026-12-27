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


  // Kehittäjän oikotie: Ctrl + Shift + Alt + oikea nuoli.
  // Toimii vain aktiivisen seikkailun sivuilla.
  function handleDeveloperSkip(event) {
    if (!event.ctrlKey || !event.shiftKey || !event.altKey ||
        event.key !== "ArrowRight" || event.repeat) return;

    const target = event.target;
    if (target && (
      target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    )) return;

    const state = read();
    if (!state.active) return;

    const path = window.location.pathname;
    const finish = (tasks, stage, url, end = false) => {
      tasks.forEach((task) => {
        if (!state.completed.includes(task)) state.completed.push(task);
      });
      state.stage = stage;
      if (end) state.active = false;
      if (!write(state)) return;
      event.preventDefault();
      window.location.assign(url);
    };

    if (path.includes("/ilmansuunnat/") || state.stage === "directions") {
      finish([], "find", "/development/porvoo-arcade/?seikkailu=1");
    } else if (path.includes("/porvoo-arcade/") ||
               state.stage === "find" || state.stage === "identify") {
      finish(
        ["opaskartta-find", "opaskartta-identify"],
        "karttamerkit",
        "/games/vanha-kompassi/suunnistuskartta/?seikkailu=1"
      );
    } else if (path.includes("/suunnistuskartta/") ||
               state.stage === "karttamerkit") {
      finish(
        ["karttamerkit-image-to-text", "karttamerkit-text-to-image"],
        "karttasalapoliisi",
        "/development/karttasalapoliisi/?seikkailu=1"
      );
    } else if (path.includes("/karttasalapoliisi/") ||
               state.stage === "karttasalapoliisi") {
      finish(
        ["karttasalapoliisi"],
        "complete",
        "/games/vanha-kompassi/?seikkailu=valmis",
        true
      );
    }
  }

  window.addEventListener("keydown", handleDeveloperSkip, true);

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