(function () {
  try {
    var raw = localStorage.getItem("notesys-theme");
    var isDark = false;
    if (raw) {
      var parsed = JSON.parse(raw);
      isDark = Boolean(parsed && parsed.state && parsed.state.isDarkMode);
    } else if (window.matchMedia) {
      isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    if (isDark) {
      document.documentElement.classList.add("dark");
    }
  } catch (_) {
    // Ignore storage parse error
  }
})();
