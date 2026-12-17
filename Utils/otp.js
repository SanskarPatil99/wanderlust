const crypto = require("crypto");

function secret() {
    return process.env.SECRET || "mysupersecretcode";
}

function generateOtp() {
    return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
    return crypto.createHmac("sha256", secret()).update(String(otp)).digest("hex");
}

function otpMatches(otp, hash) {
    const a = Buffer.from(hashOtp(otp), "hex");
    const b = Buffer.from(String(hash), "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function maskEmail(email) {
    const [name, domain] = String(email).split("@");
    if (!domain) return email;
    return name.slice(0, 2) + "***@" + domain;
}

module.exports = { generateOtp, hashOtp, otpMatches, maskEmail };