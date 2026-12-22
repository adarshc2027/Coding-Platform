const mongoose = require('mongoose');

async function main() {
    const uri = process.env.DB_CONNECT_STRING;
    if (!uri) {
        throw new Error('DB_CONNECT_STRING environment variable is required');
    }

    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
    });
}

module.exports = main;
