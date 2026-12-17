require("dotenv").config();
const mongoose = require("mongoose");

const LOCAL_URL = "mongodb://127.0.0.1:27017/wanderlust";
const ATLAS_URL = process.env.ATLASDB_URL;
const HOST_USERNAME = process.argv[2];

async function run() {
    if (!ATLAS_URL) throw new Error("ATLASDB_URL is missing in .env");
    if (!HOST_USERNAME) throw new Error("Usage: node copyListings.js <host-username>");

    console.log("Connecting to local DB...");
    const local = await mongoose.createConnection(LOCAL_URL).asPromise();
    console.log("Connecting to Atlas...");
    const atlas = await mongoose.createConnection(ATLAS_URL).asPromise();

    const host = await atlas.collection("users").findOne({ username: HOST_USERNAME });
    if (!host) {
        throw new Error(`No user "${HOST_USERNAME}" found in Atlas. Sign up on the live site first.`);
    }
    if (host.role !== "host") {
        throw new Error(`User "${HOST_USERNAME}" is not a Host account.`);
    }

    const listings = await local.collection("listings").find({}).toArray();
    const reviews = await local.collection("reviews").find({}).toArray();
    console.log(`Found ${listings.length} listings and ${reviews.length} reviews locally.`);

    if (reviews.length) {
        await atlas.collection("reviews").bulkWrite(
            reviews.map((r) => ({
                replaceOne: { filter: { _id: r._id }, replacement: r, upsert: true },
            }))
        );
    }

    if (listings.length) {
        await atlas.collection("listings").bulkWrite(
            listings.map((l) => ({
                replaceOne: {
                    filter: { _id: l._id },
                    replacement: { ...l, owner: host._id },
                    upsert: true,
                },
            }))
        );
    }

    console.log(`Done. Copied ${listings.length} listings and ${reviews.length} reviews, owned by "${HOST_USERNAME}".`);
    await local.close();
    await atlas.close();
}

run().catch((err) => {
    console.error("FAILED:", err.message);
    process.exit(1);
});