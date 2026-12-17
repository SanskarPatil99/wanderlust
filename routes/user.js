const express = require("express");
const router = express.Router();
const passport = require("passport");
const User = require("../models/User.js");
const { saveRedirectUrl, isLoggedIn } = require("../middleware.js");
const { sendEmail, escapeHtml } = require("../Utils/mailer.js");
const { generateOtp, hashOtp, otpMatches, maskEmail } = require("../Utils/otp.js");

// Set to false if you want OTP only at signup (not at every login)
const REQUIRE_LOGIN_OTP = true;

const OTP_TTL_MS = 10 * 60 * 1000;   // code valid for 10 minutes
const MAX_ATTEMPTS = 5;              // wrong tries allowed
const RESEND_COOLDOWN_MS = 30 * 1000; // wait before resending

const wrapAsync = require("../Utils/WrapAsync.js");

function homeFor(user) {
    return user.role === "host" ? "/host/dashboard" : "/listings";
}

function saveSession(req) {
    return new Promise((resolve, reject) => {
        req.session.save((err) => (err ? reject(err) : resolve()));
    });
}

function otpEmailHtml(otp, purpose) {
    const action = purpose === "signup" ? "finish creating your account" : "log in";
    return `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;">
            <h2>Your Wanderlust verification code</h2>
            <p>Use this code to ${action}:</p>
            <p style="font-size:32px;letter-spacing:8px;font-weight:bold;">${otp}</p>
            <p>It expires in 10 minutes. If you didn't request it, you can ignore this email.</p>
        </div>`;
}

// Creates an OTP, emails it, and remembers it (hashed) in the session
async function issueOtp(req, data) {
    const otp = generateOtp();
    await sendEmail({
        to: data.email,
        subject: `Your Wanderlust code: ${otp}`,
        html: otpEmailHtml(otp, data.purpose),
    });
    req.session.pendingAuth = {
        ...data,
        otpHash: hashOtp(otp),
        expires: Date.now() + OTP_TTL_MS,
        attempts: 0,
        lastSent: Date.now(),
    };
    await saveSession(req);
}

function sendWelcomeEmail(username, email, role) {
    const isHost = role === "host";
    sendEmail({
        to: email,
        subject: "Welcome to Wanderlust!",
        html: `
            <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;">
                <h2>Welcome to Wanderlust, ${escapeHtml(username)}! 🌍</h2>
                <p>${
                    isHost
                        ? "Your email is verified and your host account is ready. Add your first listing and start welcoming guests."
                        : "Your email is verified and your account is ready. Explore stays and book your next trip."
                }</p>
                <p>Happy travels,<br>The Wanderlust team</p>
            </div>`,
    }).catch((err) => console.error("Welcome email failed:", err.message));
}

// ---------------- Signup ----------------
router.get("/signup", (req, res) => {
    if (req.isAuthenticated()) return res.redirect(homeFor(req.user));
    res.render("users/signup.ejs");
});

router.post("/signup", wrapAsync(async (req, res) => {
    const { username, email, password, role } = req.body;
    if (!username || !email || !password) {
        req.flash("error", "Please fill in all fields.");
        return res.redirect("/signup");
    }

    const existing = await User.findOne({ username });
    if (existing) {
        req.flash("error", "That username is already taken.");
        return res.redirect("/signup");
    }

    try {
        await issueOtp(req, {
            purpose: "signup",
            username,
            email,
            password,
            role: role === "host" ? "host" : "guest",
        });
    } catch (err) {
        console.error("OTP email failed:", err.message);
        req.flash("error", "Couldn't send the verification email. Check the address and try again.");
        return res.redirect("/signup");
    }

    req.flash("success", "We sent a 6-digit code to your email.");
    res.redirect("/verify-otp");
}));

// ---------------- Login ----------------
router.get("/login", (req, res) => {
    if (req.isAuthenticated()) return res.redirect(homeFor(req.user));
    res.render("users/login.ejs");
});

router.post("/login", saveRedirectUrl, (req, res, next) => {
    passport.authenticate("local", async (err, user, info) => {
        try {
            if (err) return next(err);
            if (!user) {
                req.flash("error", (info && info.message) || "Invalid username or password.");
                return res.redirect("/login");
            }

            // OTP turned off: log in directly
            if (!REQUIRE_LOGIN_OTP) {
                const redirectUrl = res.locals.redirectUrl;
                return req.login(user, (e) => {
                    if (e) return next(e);
                    req.flash("success", "Welcome back to Wanderlust!");
                    res.redirect(redirectUrl || homeFor(user));
                });
            }

            try {
                await issueOtp(req, {
                    purpose: "login",
                    userId: String(user._id),
                    email: user.email,
                    redirectUrl: res.locals.redirectUrl || null,
                });
            } catch (e) {
                console.error("OTP email failed:", e.message);
                req.flash("error", "Couldn't send the verification email. Please try again.");
                return res.redirect("/login");
            }

            req.flash("success", "We sent a 6-digit code to your email.");
            res.redirect("/verify-otp");
        } catch (e) {
            next(e);
        }
    })(req, res, next);
});

// ---------------- OTP page ----------------
router.get("/verify-otp", (req, res) => {
    const pending = req.session.pendingAuth;
    if (!pending) return res.redirect("/login");
    res.render("users/verify-otp.ejs", {
        maskedEmail: maskEmail(pending.email),
        purpose: pending.purpose,
    });
});

router.post("/verify-otp", wrapAsync(async (req, res, next) => {
    const pending = req.session.pendingAuth;
    if (!pending) {
        req.flash("error", "Your session expired. Please start again.");
        return res.redirect("/login");
    }
    const back = pending.purpose === "signup" ? "/signup" : "/login";

    if (Date.now() > pending.expires) {
        delete req.session.pendingAuth;
        req.flash("error", "That code expired. Please start again.");
        return res.redirect(back);
    }
    if (pending.attempts >= MAX_ATTEMPTS) {
        delete req.session.pendingAuth;
        req.flash("error", "Too many wrong attempts. Please start again.");
        return res.redirect(back);
    }

    const code = String(req.body.otp || "").trim();
    if (!otpMatches(code, pending.otpHash)) {
        pending.attempts += 1;
        req.session.pendingAuth = pending;
        const left = MAX_ATTEMPTS - pending.attempts;
        req.flash("error", `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`);
        await saveSession(req);
        return res.redirect("/verify-otp");
    }

    // Code is correct
    const data = { ...pending };
    delete req.session.pendingAuth;

    if (data.purpose === "signup") {
        try {
            const newUser = new User({
                email: data.email,
                username: data.username,
                role: data.role,
            });
            const registeredUser = await User.register(newUser, data.password);
            sendWelcomeEmail(data.username, data.email, data.role);
            return req.login(registeredUser, (err) => {
                if (err) return next(err);
                req.flash("success", "Email verified. Welcome to Wanderlust!");
                res.redirect(homeFor(registeredUser));
            });
        } catch (e) {
            req.flash("error", e.message);
            return res.redirect("/signup");
        }
    }

    // login
    const user = await User.findById(data.userId);
    if (!user) {
        req.flash("error", "Account not found. Please log in again.");
        return res.redirect("/login");
    }
    req.login(user, (err) => {
        if (err) return next(err);
        req.flash("success", "Welcome back to Wanderlust!");
        res.redirect(data.redirectUrl || homeFor(user));
    });
}));

router.post("/resend-otp", wrapAsync(async (req, res) => {
    const pending = req.session.pendingAuth;
    if (!pending) return res.redirect("/login");

    const wait = RESEND_COOLDOWN_MS - (Date.now() - pending.lastSent);
    if (wait > 0) {
        req.flash("error", `Please wait ${Math.ceil(wait / 1000)} seconds before requesting a new code.`);
        return res.redirect("/verify-otp");
    }

    const { otpHash, expires, attempts, lastSent, ...data } = pending;
    try {
        await issueOtp(req, data);
        req.flash("success", "A new code was sent.");
    } catch (err) {
        console.error("OTP resend failed:", err.message);
        req.flash("error", "Couldn't send the email. Try again shortly.");
    }
    res.redirect("/verify-otp");
}));

// ---------------- Rest ----------------
router.get("/profile", isLoggedIn, (req, res) => {
    res.render("users/profile.ejs");
});

// POST so another site can't log people out with a hidden <img>/link
router.post("/logout", (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        req.flash("success", "You are logged out!");
        res.redirect("/login");
    });
});

module.exports = router;