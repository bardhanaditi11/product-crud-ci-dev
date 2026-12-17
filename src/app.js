
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const productRoutes = require("./router/product.route");
const errorMiddleware = require("./middleware/error.middleware");

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors());

// Request parsing
app.use(express.json({ limit: "10kb" }));

// HTTP request logging
if (process.env.NODE_ENV !== "test") {
  app.use(morgan("combined"));
}


// Health check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "nodejs-eslint-ci project API is running",
    environment: process.env.NODE_ENV || "development"
  });
});

// Product API
app.use("/api/v1/products", productRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});
app.use(errorMiddleware);
module.exports = app;
