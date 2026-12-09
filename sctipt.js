const menuToggle = document.querySelector(".menu-toggle");
const menuClose = document.querySelector(".menu-close");
const navigation = document.querySelector(".primary-navigation");

function setMenuOpen(isOpen) {
    navigation.classList.toggle("is-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");

    if (isOpen) {
        navigation.querySelector("a").focus();
    } else {
        menuToggle.focus();
    }
}

menuToggle.addEventListener("click", () => {
    setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
});

menuClose.addEventListener("click", () => setMenuOpen(false));

navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
        if (window.matchMedia("(max-width: 760px)").matches) {
            setMenuOpen(false);
        }
    });
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
    }
});

document.querySelectorAll(".favorite-button").forEach((button) => {
    button.addEventListener("click", () => {
        const isSaved = button.getAttribute("aria-pressed") !== "true";
        const destinationName = button.closest(".destination-card").querySelector(".card-title h3").textContent;
        const icon = button.querySelector("i");

        button.setAttribute("aria-pressed", String(isSaved));
        button.setAttribute("aria-label", `${isSaved ? "Remove" : "Save"} ${destinationName} ${isSaved ? "from" : "to"} favourites`);
        icon.classList.toggle("fa-solid", isSaved);
        icon.classList.toggle("fa-regular", !isSaved);
    });
});

