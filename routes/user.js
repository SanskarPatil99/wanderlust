const express = require("express");
const router = express.Router();
const passport = require("passport");
const User = require("../models/User.js");
const { saveRedirectUrl, isLoggedIn } = require("../middleware.js");
const { sendEmail, escapeHtml } = require("../Utils/mailer.js");

function wrapAsync(fn) {
    return function (req, res, next) {
        fn(req, res, next).catch(next);
    };
}

function homeFor(user) {
    return user.role === "host" ? "/host/dashboard" : "/listings";
}

router.get("/signup", (req, res) => {
    res.render("users/signup.ejs");
});

router.post("/signup", wrapAsync(async (req, res, next) => {
    try {
        const { username, email, password, role } = req.body;
        const safeRole = role === "host" ? "host" : "guest";
        const newUser = new User({ email, username, role: safeRole });
        const registeredUser = await User.register(newUser, password);

        // Welcome email (runs in the background, never blocks or breaks signup)
        const isHost = safeRole === "host";
        sendEmail({
            to: email,
            subject: "Welcome to Wanderlust!",
            html: `
                <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;">
                    <h2>Welcome to Wanderlust, ${escapeHtml(username)}! 🌍</h2>
                    <p>${
                        isHost
                            ? "Your host account is ready. Add your first listing and start welcoming guests."
                            : "Your account is ready. Explore stays and book your next trip."
                    }</p>
                    <p>Happy travels,<br>The Wanderlust team</p>
                </div>`,
        }).catch((err) => console.error("Welcome email failed:", err.message));

        req.login(registeredUser, (err) => {
            if (err) return next(err);
            req.flash("success", "Welcome to Wanderlust!");
            res.redirect(homeFor(registeredUser));
        });
    } catch (e) {
        req.flash("error", e.message);
        res.redirect("/signup");
    }
}));

router.get("/login", (req, res) => {
    res.render("users/login.ejs");
});

router.post(
    "/login",
    saveRedirectUrl,
    passport.authenticate("local", {
        failureRedirect: "/login",
        failureFlash: true,
    }),
    (req, res) => {
        req.flash("success", "Welcome back to Wanderlust!");
        res.redirect(res.locals.redirectUrl || homeFor(req.user));
    }
);

router.get("/profile", isLoggedIn, (req, res) => {
    res.render("users/profile.ejs");
});

router.get("/logout", (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        req.flash("success", "You are logged out!");
        res.redirect("/login");
    });
});

module.exports = router;