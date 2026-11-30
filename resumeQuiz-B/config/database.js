const mongoose = require("mongoose");

let connectionPromise;

async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!process.env.MONGODB_URI) {
    const error = new Error("MONGODB_URI is not configured");
    error.status = 503;
    throw error;
  }

  if (mongoose.connection.readyState === 2 && connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
    .then(() => mongoose.connection)
    .catch((error) => {
      connectionPromise = undefined;
      error.status = 503;
      throw error;
    });

  return connectionPromise;
}

module.exports = { connectToDatabase };
