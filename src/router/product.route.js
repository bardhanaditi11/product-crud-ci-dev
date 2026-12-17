
const express = require("express");

const productController = require("../controller/product.controller");

const router = express.Router();

// CREATE PRODUCT
router.post("/", productController.createProduct);

// GET ALL PRODUCTS
router.get("/", productController.getAllProducts);

// GET SINGLE PRODUCT
router.get("/:id", productController.getProductById);

// UPDATE PRODUCT
router.patch("/:id", productController.updateProduct);

// DELETE PRODUCT
router.delete("/:id", productController.deleteProduct);

module.exports = router;
