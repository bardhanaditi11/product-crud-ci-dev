
const mongoose = require("mongoose");
const os = require("node:os");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;

jest.setTimeout(30000);

beforeAll(async () => {
  try {
    console.log("Starting test MongoDB...");

    mongoServer = await MongoMemoryServer.create();

    const mongoUri = mongoServer.getUri();

    await mongoose.connect(mongoUri, {
      runtimeAdapters: {
        os: os
      }
    });

    console.log("Test MongoDB connected successfully");

  } catch (error) {
    console.error("MongoDB setup failed:", error);
    throw error;
  }
}, 30000);

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;

    await Promise.all(
      Object.values(collections).map((collection) =>
        collection.deleteMany({})
      )
    );
  }
});

afterAll(async () => {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    if (mongoServer) {
      await mongoServer.stop();
    }

    console.log("Test MongoDB stopped successfully");

  } catch (error) {
    console.error("MongoDB cleanup failed:", error);
    throw error;
  }
}, 30000);
