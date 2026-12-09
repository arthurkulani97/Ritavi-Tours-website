(() => {
    const root = document.documentElement;
    const themeKey = "ritavi-theme";

    let savedTheme = null;
    try {
        savedTheme = localStorage.getItem(themeKey);
    } catch {
        // Storage can be disabled; the theme toggle still works for this page.
    }

    const applyTheme = (theme) => {
        root.dataset.theme = theme;
        const isDark = theme === "dark";
        document.querySelectorAll(".theme-toggle").forEach((button) => {
            const label = isDark ? "Dark" : "Light";
            const nextLabel = isDark ? "light" : "dark";
            button.setAttribute("aria-label", `Switch to ${nextLabel} mode`);
            button.setAttribute("title", `Switch to ${nextLabel} mode`);
            button.querySelector("i").className = `fa-solid ${isDark ? "fa-moon" : "fa-sun"}`;
            button.querySelector(".theme-toggle-label").textContent = label;
        });
        const themeColor = document.querySelector('meta[name="theme-color"]');
        if (themeColor) themeColor.content = isDark ? "#090c10" : "#f5f7f8";
    };

    applyTheme(savedTheme === "light" ? "light" : "dark");

    document.querySelectorAll(".theme-toggle").forEach((button) => {
        button.addEventListener("click", () => {
            const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
            applyTheme(nextTheme);
            try {
                localStorage.setItem(themeKey, nextTheme);
            } catch {
                // Keep the selected theme active until this page is closed.
            }
        });
    });
})();
