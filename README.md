# Wanderlust 🌍

An Airbnb-style stay booking web app. Guests discover and book stays, hosts list their places and manage booking requests. Every login is protected with an email one-time code (OTP).

**Live demo:** https://wanderlust-cszs.onrender.com/listings

## Features

**For everyone**
- Browse and search stays by city, state or country
- Signup and login with email OTP verification (6-digit code, 10 minute expiry, 5 attempts)
- Two account types: **Guest** and **Host**
- In-app alerts (notifications) for booking updates

**For guests**
- Request a booking with dates and number of guests
- Date clash checking and automatic price calculation
- "Your next trip" card on the home page
- Trips page with booking status and cancel option
- Leave reviews and ratings on listings

**For hosts**
- Dashboard with listings, pending requests, confirmed bookings and revenue
- Accept or decline booking requests
- Add, edit and delete listings
- Remove reviews from their own listings

**UI**
- Minimalist design with a calm green palette
- Mobile-first: bottom tab bar on phones, top navigation on desktop
- Fully responsive layouts

## How it works

```mermaid
flowchart TD
    A[Visitor] --> B{Account?}
    B -- No --> C[Sign up: username, email, password, role]
    B -- Yes --> D[Log in]
    C --> E[6-digit OTP sent by email]
    D --> E
    E --> F{Code correct?}
    F -- No --> E
    F -- Yes --> G{Role}
    G -- Guest --> H[Explore stays]
    G -- Host --> I[Host dashboard]
    H --> J[Open listing and request booking]
    J --> K[Host gets an alert]
    K --> L{Host decision}
    L -- Accept --> M[Booking confirmed, guest alerted]
    L -- Decline --> N[Booking declined, guest alerted]
    I --> O[Add or edit listings]
    I --> K
```

## Tech stack

| Layer | Technology |
|---|---|
| Server | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Views | EJS with ejs-mate layouts, Bootstrap 5, Font Awesome |
| Auth | Passport (local strategy), passport-local-mongoose |
| Sessions | express-session stored in MongoDB (connect-mongo) |
| Email | Brevo API (OTP and welcome emails) |
| Validation | Joi |
| Hosting | Render, MongoDB Atlas |

## Project structure

```
wanderlust/
├── app.js               # Server setup, sessions, listing and review routes
├── middleware.js        # isLoggedIn, isHost, isGuest, isOwner
├── schema.js            # Joi validation for listings
├── models/              # User, Listing, Review, Booking, Notification
├── routes/
│   ├── user.js          # Signup, login, OTP, profile, logout
│   └── booking.js       # Bookings, host dashboard, notifications
├── Utils/               # mailer, otp helpers, wrapAsync
├── views/               # EJS templates (layouts, includes, pages)
├── public/css/          # Stylesheets (app.css is the post-login UI)
└── init/                # Sample listing data
```

## Run locally

**Requirements:** Node.js 20 or newer, and MongoDB (local or Atlas).

```bash
git clone https://github.com/SanskarPatil99/wanderlust.git
cd wanderlust
npm install
```

Create a `.env` file in the project root:

```env
ATLASDB_URL=your_mongodb_connection_string
SECRET=any_long_random_text
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=your_verified_sender_email
```

If `ATLASDB_URL` is not set, the app uses `mongodb://127.0.0.1:27017/wanderlust`.

Start the app:

```bash
npm start
```

Open http://localhost:8080

## Deploying on Render

1. Push the repo to GitHub and create a **Web Service** on Render.
2. Build command: `npm install`. Start command: `npm start`.
3. Add environment variables: `NODE_ENV=production`, `ATLASDB_URL`, `SECRET`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`.
4. In production the app requires `SECRET` and will not start without it.

## Security notes

- Passwords are hashed by passport-local-mongoose
- OTPs are stored hashed, expire after 10 minutes and allow 5 wrong attempts
- Sessions use httpOnly, sameSite and secure (in production) cookies
- Logout is a POST request
- Role checks protect host-only and guest-only routes, and only a listing's owner can edit or delete it

## Author
Made by **Sanskar Patil**
