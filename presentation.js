/**
 * Smart Instrumentation System for Agricultural Products — 20-Slide Deck Controller
 * Handles keyboard/button navigation, slide index jumper, progress bar, and Slide 2 slider.
 */

document.addEventListener("DOMContentLoaded", () => {
    const slides = Array.from(document.querySelectorAll(".main-screen"));
    const prevBtn = document.getElementById("navPrev");
    const nextBtn = document.getElementById("navNext");
    const counterBtn = document.getElementById("slideCounterBtn");
    const drawer = document.getElementById("slideDrawer");
    const progressFill = document.getElementById("deckProgressFill");

    let currentSlide = 0;

    const pad = (n) => String(n).padStart(2, "0");

    // Build quick slide index drawer
    slides.forEach((slide, idx) => {
        const btn = document.createElement("button");
        btn.className = "drawer-item";
        const title = slide.getAttribute("data-title") || `Slide ${idx + 1}`;
        btn.innerHTML = `<span class="drawer-num">${pad(idx + 1)}</span><span>${title}</span>`;
        btn.addEventListener("click", () => {
            goToSlide(idx);
            drawer.classList.remove("open");
        });
        drawer.appendChild(btn);
    });

    function updateNav() {
        prevBtn.disabled = currentSlide === 0;
        nextBtn.disabled = currentSlide === slides.length - 1;
        counterBtn.textContent = `${pad(currentSlide + 1)} / ${pad(slides.length)}`;

        const pct = ((currentSlide + 1) / slides.length) * 100;
        if (progressFill) progressFill.style.width = `${pct}%`;

        Array.from(drawer.children).forEach((item, idx) => {
            item.classList.toggle("current", idx === currentSlide);
        });
    }

    function goToSlide(index) {
        if (index < 0 || index >= slides.length || index === currentSlide) return;

        const goingForward = index > currentSlide;
        slides[currentSlide].classList.remove("active");
        slides[currentSlide].classList.toggle("prev-slide", goingForward);

        currentSlide = index;
        slides[currentSlide].classList.remove("prev-slide");
        slides[currentSlide].classList.add("active");
        slides[currentSlide].scrollTop = 0;

        updateNav();
    }

    prevBtn.addEventListener("click", () => goToSlide(currentSlide - 1));
    nextBtn.addEventListener("click", () => goToSlide(currentSlide + 1));

    counterBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        drawer.classList.toggle("open");
    });

    document.addEventListener("click", (e) => {
        if (!drawer.contains(e.target) && e.target !== counterBtn) {
            drawer.classList.remove("open");
        }
    });

    // Keyboard navigation
    document.addEventListener("keydown", (e) => {
        if (e.target.tagName === "INPUT" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
            return;
        }
        if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) {
            if (currentSlide < slides.length - 1) {
                e.preventDefault();
                goToSlide(currentSlide + 1);
            }
        } else if (e.key === "ArrowLeft" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) {
            if (currentSlide > 0) {
                e.preventDefault();
                goToSlide(currentSlide - 1);
            }
        } else if (e.key === "Escape") {
            drawer.classList.remove("open");
        }
    });

    // Slide 02: Fresh vs Rotten Apple Slider
    const compareSlider = document.getElementById("compareSlider");
    const appleForeground = document.getElementById("appleForeground");
    const appleSliderLine = document.getElementById("appleSliderLine");

    if (compareSlider && appleForeground && appleSliderLine) {
        const updateApple = (val) => {
            appleForeground.style.clipPath = `polygon(0 0, ${val}% 0, ${val}% 100%, 0 100%)`;
            appleSliderLine.style.left = `${val}%`;
        };
        compareSlider.addEventListener("input", (e) => updateApple(e.target.value));
        updateApple(compareSlider.value);
    }

    updateNav();
});
