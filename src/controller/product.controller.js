const mongoose = require("mongoose");
const asyncHandler = require("../utils/asyncHandler");
const Product = require("../models/product.model");
const AppError = require("../utils/AppError");
const { getString, escapeRegex } = require("../utils/queryHelpers");

const UPDATABLE_FIELDS = ["name", "description", "price", "stock", "category", "isActive"];
const SORTABLE_FIELDS = ["createdAt", "name", "price", "stock"];

const requireValidId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid product ID", 400);
  }
};

// Reads a price query value. Returns undefined when absent, throws 400 when not a non-negative number.
const parsePrice = (value, name) => {
  if (value === undefined) {
    return undefined;
  }

  const number = Number(getString(value));
  if (getString(value) === "" || !Number.isFinite(number) || number < 0) {
    throw new AppError(`${name} must be a non-negative number`, 400);
  }
  return number;
};

// Builds the MongoDB filter from the list query string
const buildListFilter = (query) => {
  const filter = {};

  const search = getString(query.search).trim();
  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: "i" };
  }

  const category = getString(query.category).trim();
  if (category) {
    filter.category = category;
  }

  if (query.isActive !== undefined) {
    if (!["true", "false"].includes(query.isActive)) {
      throw new AppError("Invalid isActive filter", 400);
    }
    filter.isActive = query.isActive === "true";
  }

  const minPrice = parsePrice(query.minPrice, "minPrice");
  const maxPrice = parsePrice(query.maxPrice, "maxPrice");

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new AppError("minPrice cannot be greater than maxPrice", 400);
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) {
      filter.price.$gte = minPrice;
    }
    if (maxPrice !== undefined) {
      filter.price.$lte = maxPrice;
    }
  }

  return filter;
};

const buildSort = (query) => {
  const sortBy = query.sortBy === undefined ? "createdAt" : getString(query.sortBy);
  if (!SORTABLE_FIELDS.includes(sortBy)) {
    throw new AppError(`sortBy must be one of: ${SORTABLE_FIELDS.join(", ")}`, 400);
  }

  const order = query.order === undefined ? "desc" : getString(query.order);
  if (!["asc", "desc"].includes(order)) {
    throw new AppError("order must be asc or desc", 400);
  }

  const direction = order === "asc" ? 1 : -1;
  return { [sortBy]: direction, _id: direction };
};

class ProductController {
  createProduct = asyncHandler(async (req, res) => {
    const { name, description, price, stock, category, isActive } = req.body;

    const product = await Product.create({
      name,
      description,
      price,
      stock,
      category,
      isActive, // optional; the model default (true) applies when omitted
    });

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  });

  getAllProducts = asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const filter = buildListFilter(req.query);
    const sort = buildSort(req.query);

    const [products, total] = await Promise.all([
      Product.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  });

  getProductById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    requireValidId(id);

    const product = await Product.findById(id).lean();

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: product,
    });
  });

  // One database call: the update either finds the product or reports 404 (no race between two queries)
  updateProduct = asyncHandler(async (req, res) => {
    const { id } = req.params;
    requireValidId(id);

    // Express 5 leaves req.body undefined when the request has no body
    const body = req.body ?? {};
    const fields = Object.keys(body);

    if (fields.length === 0) {
      throw new AppError("At least one field is required", 400);
    }

    const invalidFields = fields.filter((field) => !UPDATABLE_FIELDS.includes(field));
    if (invalidFields.length > 0) {
      throw new AppError(`Invalid fields: ${invalidFields.join(", ")}`, 400);
    }

    const updates = Object.fromEntries(fields.map((field) => [field, body[field]]));

    const product = await Product.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  });

  deleteProduct = asyncHandler(async (req, res) => {
    const { id } = req.params;
    requireValidId(id);

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  });
}

module.exports = new ProductController();
