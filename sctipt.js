const menuToggle = document.querySelector(".menu-toggle");
const menuClose = document.querySelector(".menu-close");
const navigation = document.querySelector(".primary-navigation");

function setMenuOpen(isOpen, restoreFocus = true) {
    navigation.classList.toggle("is-open", isOpen);
    document.body.classList.toggle("menu-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");

    if (isOpen) {
        navigation.querySelector("a").focus();
    } else if (restoreFocus) {
        menuToggle.focus();
    }
}

menuToggle.addEventListener("click", () => {
    setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
});

menuClose.addEventListener("click", () => setMenuOpen(false));

navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", (event) => {
        const linkUrl = new URL(link.href, window.location.href);
        if (linkUrl.pathname !== window.location.pathname || linkUrl.search !== window.location.search || !linkUrl.hash) return;

        const target = document.getElementById(decodeURIComponent(linkUrl.hash.slice(1)));
        if (!target) return;

        event.preventDefault();
        if (window.matchMedia("(max-width: 900px)").matches) {
            setMenuOpen(false, false);
        }

        history.pushState(null, "", linkUrl.hash);
        const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        if (linkUrl.hash === "#home") {
            window.scrollTo({ top: 0, behavior });
        } else {
            target.scrollIntoView({ behavior, block: "start" });
        }
    });
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
    }
});

const destinationCarousel = document.querySelector("[data-destination-carousel]");

if (destinationCarousel) {
    const track = destinationCarousel.querySelector(".destination-grid");
    const cards = Array.from(track.querySelectorAll(".destination-card"));
    const dots = Array.from(destinationCarousel.querySelectorAll(".destination-carousel-dot"));
    const previousButton = destinationCarousel.querySelector("[data-carousel-prev]");
    const nextButton = destinationCarousel.querySelector("[data-carousel-next]");
    const status = destinationCarousel.querySelector(".destination-carousel-status");
    let activeIndex = 0;
    let scrollFrame = 0;
    let autoAdvanceTimer = 0;
    let pauseForPointer = false;
    let pauseForFocus = false;

    const updateControls = () => {
        const trackLeft = track.getBoundingClientRect().left;
        activeIndex = cards.reduce((closestIndex, card, index) => {
            const closestDistance = Math.abs(cards[closestIndex].getBoundingClientRect().left - trackLeft);
            const distance = Math.abs(card.getBoundingClientRect().left - trackLeft);
            return distance < closestDistance ? index : closestIndex;
        }, 0);
        dots.forEach((dot, index) => dot.setAttribute("aria-current", String(index === activeIndex)));
        previousButton.disabled = activeIndex === 0;
        nextButton.disabled = activeIndex === cards.length - 1;
        status.textContent = `${activeIndex + 1} of ${cards.length}`;
    };

    const showCard = (index) => {
        const card = cards[(index + cards.length) % cards.length];
        const trackLeft = track.getBoundingClientRect().left;
        const cardLeft = card.getBoundingClientRect().left;
        const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        track.scrollTo({ left: track.scrollLeft + cardLeft - trackLeft - 3, behavior });
    };

    const scheduleAutoAdvance = () => {
        window.clearTimeout(autoAdvanceTimer);
        if (
            !window.matchMedia("(max-width: 520px)").matches ||
            document.hidden || pauseForPointer || pauseForFocus
        ) return;

        autoAdvanceTimer = window.setTimeout(() => {
            updateControls();
            showCard(activeIndex + 1);
        }, 30000);
    };

    previousButton.addEventListener("click", () => { showCard(activeIndex - 1); scheduleAutoAdvance(); });
    nextButton.addEventListener("click", () => { showCard(activeIndex + 1); scheduleAutoAdvance(); });
    dots.forEach((dot, index) => dot.addEventListener("click", () => { showCard(index); scheduleAutoAdvance(); }));
    track.addEventListener("scroll", () => {
        scheduleAutoAdvance();
        if (scrollFrame) cancelAnimationFrame(scrollFrame);
        scrollFrame = requestAnimationFrame(() => {
            updateControls();
            scrollFrame = 0;
        });
    }, { passive: true });
    track.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            showCard(activeIndex + (event.key === "ArrowRight" ? 1 : -1));
            scheduleAutoAdvance();
        }
    });
    track.addEventListener("pointerenter", () => { pauseForPointer = true; scheduleAutoAdvance(); });
    track.addEventListener("pointerleave", () => { pauseForPointer = false; scheduleAutoAdvance(); });
    track.addEventListener("focusin", () => { pauseForFocus = true; scheduleAutoAdvance(); });
    track.addEventListener("focusout", (event) => {
        if (!track.contains(event.relatedTarget)) {
            pauseForFocus = false;
            scheduleAutoAdvance();
        }
    });
    document.addEventListener("visibilitychange", scheduleAutoAdvance);
    window.addEventListener("resize", scheduleAutoAdvance);
    updateControls();
    scheduleAutoAdvance();
}
