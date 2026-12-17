(function () {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
    const stage = $(".au-stage");
    const card = $(".au-card");
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ---- Parallax, cursor glow, card tilt + spotlight ----
    if (stage && canHover && !reduce) {
        stage.addEventListener("mousemove", (e) => {
            stage.style.setProperty("--mx", ((e.clientX / window.innerWidth - 0.5) * 2).toFixed(3));
            stage.style.setProperty("--my", ((e.clientY / window.innerHeight - 0.5) * 2).toFixed(3));
            stage.style.setProperty("--cx", e.clientX + "px");
            stage.style.setProperty("--cy", e.clientY + "px");
        });
        if (card) {
            card.addEventListener("mousemove", (e) => {
                const r = card.getBoundingClientRect();
                const px = (e.clientX - r.left) / r.width;
                const py = (e.clientY - r.top) / r.height;
                card.style.setProperty("--ry", ((px - 0.5) * 6).toFixed(2) + "deg");
                card.style.setProperty("--rx", ((0.5 - py) * 6).toFixed(2) + "deg");
                card.style.setProperty("--sx", (px * 100).toFixed(1) + "%");
                card.style.setProperty("--sy", (py * 100).toFixed(1) + "%");
            });
            card.addEventListener("mouseleave", () => {
                card.style.setProperty("--rx", "0deg");
                card.style.setProperty("--ry", "0deg");
            });
        }
    }

    // ---- Typewriter headline ----
    const words = $("#auWords");
    if (words) {
        const list = words.dataset.words.split("|");
        if (reduce) {
            words.textContent = list[0];
        } else {
            let w = 0, c = 0, del = false;
            (function tick() {
                const word = list[w];
                if (!del) {
                    c++;
                    words.textContent = word.slice(0, c);
                    if (c === word.length) { del = true; return setTimeout(tick, 1500); }
                    return setTimeout(tick, 75);
                }
                c--;
                words.textContent = word.slice(0, c);
                if (c === 0) { del = false; w = (w + 1) % list.length; return setTimeout(tick, 300); }
                setTimeout(tick, 35);
            })();
        }
    }

    // ---- Log in / Sign up tabs: sliding pill + page fade ----
    const tabs = $(".au-tabs");
    if (tabs && card) {
        const active = tabs.dataset.active;
        if (!reduce) {
            tabs.dataset.active = active === "0" ? "1" : "0";
            requestAnimationFrame(() => requestAnimationFrame(() => { tabs.dataset.active = active; }));
        }
        $$(".au-tab", tabs).forEach((a, i) => {
            a.addEventListener("click", (e) => {
                if (a.classList.contains("active")) { e.preventDefault(); return; }
                if (reduce) return;
                e.preventDefault();
                $$(".au-tab", tabs).forEach((t) => t.classList.remove("active"));
                a.classList.add("active");
                tabs.dataset.active = String(i);
                card.classList.add("leaving");
                setTimeout(() => { window.location.href = a.href; }, 380);
            });
        });
    }

    // ---- Magnetic buttons ----
    if (canHover && !reduce) {
        $$(".au-btn").forEach((btn) => {
            btn.addEventListener("mousemove", (e) => {
                const r = btn.getBoundingClientRect();
                const x = (e.clientX - r.left - r.width / 2) * 0.1;
                const y = (e.clientY - r.top - r.height / 2) * 0.25;
                btn.style.transform = `translate(${x}px, ${y}px)`;
            });
            btn.addEventListener("mouseleave", () => { btn.style.transform = ""; });
        });
    }

    // ---- Show/hide password ----
    $$("[data-toggle-pw]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const input = document.getElementById(btn.dataset.togglePw);
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
            btn.innerHTML = show ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
        });
    });

    // ---- Password strength (signup only) ----
    const strength = $("#pwStrength");
    const pw = $("#password");
    if (strength && pw) {
        const label = $("#pwLabel");
        pw.addEventListener("input", () => {
            const v = pw.value;
            let s = 0;
            if (v.length >= 8) s++;
            if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
            if (/\d/.test(v)) s++;
            if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) s++;
            if (!v) s = 0;
            strength.dataset.level = s;
            label.textContent = ["", "Weak", "Okay", "Good", "Strong"][s];
        });
    }

    // ---- Form validation + loading state ----
    const form = $("#authForm");
    if (form && card) {
        form.addEventListener("submit", (e) => {
            if (!form.checkValidity()) {
                e.preventDefault();
                form.classList.add("was-validated");
                card.classList.remove("shake");
                void card.offsetWidth;
                card.classList.add("shake");
                const bad = form.querySelector(":invalid");
                if (bad) bad.focus();
                return;
            }
            const b = form.querySelector(".au-btn");
            if (b) b.classList.add("is-loading");
        });
    }
})();