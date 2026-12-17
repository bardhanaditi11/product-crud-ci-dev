const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const BASE = "/api/v1/products";
const unknownId = new mongoose.Types.ObjectId().toString();

describe("Product CRUD API", () => {
  const productData = {
    name: "MacBook Pro M4",
    description: "Apple laptop",
    price: 180000,
    stock: 10,
    category: "Electronics",
  };

  const createProduct = (overrides = {}) => request(app).post(BASE).send({ ...productData, ...overrides });

  // CREATE PRODUCT
  test("Should create a product", async () => {
    const response = await request(app)
      .post(BASE)
      .send(productData);

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeDefined();
    expect(response.body.data.name).toBe(productData.name);
    expect(response.body.data.price).toBe(productData.price);
  });

  // GET ALL PRODUCTS
  test("Should get all products", async () => {
    await request(app)
      .post(BASE)
      .send(productData);

    const response = await request(app)
      .get(BASE);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.pagination.total).toBe(1);
  });

  // GET SINGLE PRODUCT
  test("Should get a single product", async () => {
    const created = await request(app)
      .post(BASE)
      .send(productData);

    expect(created.statusCode).toBe(201);

    const productId = created.body.data._id;

    const response = await request(app)
      .get(`${BASE}/${productId}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.data._id).toBe(productId);
    expect(response.body.data.name).toBe(productData.name);
  });

  // UPDATE PRODUCT
  test("Should update a product", async () => {
    const created = await request(app)
      .post(BASE)
      .send(productData);

    expect(created.statusCode).toBe(201);

    const productId = created.body.data._id;

    const response = await request(app)
      .patch(`${BASE}/${productId}`)
      .send({
        price: 175000
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.price).toBe(175000);
  });

  // DELETE PRODUCT
  test("Should delete a product", async () => {
    const created = await request(app)
      .post(BASE)
      .send(productData);

    expect(created.statusCode).toBe(201);

    const productId = created.body.data._id;

    const response = await request(app)
      .delete(`${BASE}/${productId}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    const deletedProduct = await request(app)
      .get(`${BASE}/${productId}`);

    expect(deletedProduct.statusCode).toBe(404);
  });

  // VALIDATION
  test("Should reject product without required fields", async () => {
    const response = await request(app)
      .post(BASE)
      .send({
        name: "AB"
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });

  describe("Malformed requests", () => {
    test("malformed JSON body returns 400, not 500", async () => {
      const response = await request(app)
        .post(BASE)
        .set("Content-Type", "application/json")
        .send("{ not valid json");

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toBe("Request body is not valid JSON");
    });

    test("body larger than 10kb returns 413", async () => {
      const response = await request(app)
        .post(BASE)
        .send({ ...productData, description: "x".repeat(11 * 1024) });

      expect(response.statusCode).toBe(413);
    });

    test("invalid product id returns 400 on read, update and delete", async () => {
      expect((await request(app).get(`${BASE}/not-an-id`)).statusCode).toBe(400);
      expect((await request(app).patch(`${BASE}/not-an-id`).send({ price: 1 })).statusCode).toBe(400);
      expect((await request(app).delete(`${BASE}/not-an-id`)).statusCode).toBe(400);
    });
  });

  describe("Update", () => {
    test("returns 404 for an unknown product (was 200 with data null)", async () => {
      const response = await request(app)
        .patch(`${BASE}/${unknownId}`)
        .send({ price: 1000 });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe("Product not found");
    });

    test("PATCH with no body returns 400, not 500", async () => {
      const created = await createProduct();
      const response = await request(app).patch(`${BASE}/${created.body.data._id}`);

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toBe("At least one field is required");
    });

    test("rejects fields that are not updatable", async () => {
      const created = await createProduct();
      const response = await request(app)
        .patch(`${BASE}/${created.body.data._id}`)
        .send({ _id: unknownId, createdAt: "2020-01-01" });

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toContain("Invalid fields");
    });

    test("validation still runs on update (negative price)", async () => {
      const created = await createProduct();
      const response = await request(app)
        .patch(`${BASE}/${created.body.data._id}`)
        .send({ price: -5 });

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toContain("Price cannot be negative");
    });
  });

  describe("Delete", () => {
    test("returns 404 for an unknown product", async () => {
      const response = await request(app).delete(`${BASE}/${unknownId}`);
      expect(response.statusCode).toBe(404);
    });
  });

  describe("Listing, search and filters", () => {
    test("search is case-insensitive", async () => {
      await createProduct({ name: "MacBook Air" });
      await createProduct({ name: "Dell XPS" });

      const response = await request(app).get(`${BASE}?search=macbook`);

      expect(response.body.data.map((p) => p.name)).toEqual(["MacBook Air"]);
    });

    test("search treats regex characters literally", async () => {
      await createProduct({ name: "Model 3.0 Pro" });
      await createProduct({ name: "Model 3X0 Pro" });

      const response = await request(app).get(`${BASE}?search=${encodeURIComponent("3.0")}`);

      expect(response.body.data.map((p) => p.name)).toEqual(["Model 3.0 Pro"]);
    });

    test("a search of .* does not match every product", async () => {
      await createProduct({ name: "Keyboard Basic" });

      const response = await request(app).get(`${BASE}?search=${encodeURIComponent(".*")}`);

      expect(response.body.pagination.total).toBe(0);
    });

    test("a repeated query parameter does not crash the list; the repeated value is ignored", async () => {
      await createProduct();

      const response = await request(app).get(`${BASE}?search=a&search=b&category=x&category=y`);

      expect(response.statusCode).toBe(200);
      expect(response.body.data).toHaveLength(1);
    });

    test("filters by category", async () => {
      await createProduct({ name: "Phone One", category: "Mobiles" });
      await createProduct({ name: "Laptop One", category: "Electronics" });

      const response = await request(app).get(`${BASE}?category=Mobiles`);

      expect(response.body.data.map((p) => p.name)).toEqual(["Phone One"]);
    });

    test("filters by price range", async () => {
      await createProduct({ name: "Cheap Item", price: 500 });
      await createProduct({ name: "Mid Item", price: 5000 });
      await createProduct({ name: "Expensive Item", price: 90000 });

      const response = await request(app).get(`${BASE}?minPrice=1000&maxPrice=10000`);

      expect(response.body.data.map((p) => p.name)).toEqual(["Mid Item"]);
    });

    test("minPrice greater than maxPrice returns 400", async () => {
      const response = await request(app).get(`${BASE}?minPrice=9000&maxPrice=100`);

      expect(response.statusCode).toBe(400);
    });

    test("non-numeric or negative price filter returns 400", async () => {
      expect((await request(app).get(`${BASE}?minPrice=abc`)).statusCode).toBe(400);
      expect((await request(app).get(`${BASE}?maxPrice=-1`)).statusCode).toBe(400);
    });

    test("sorts by price ascending", async () => {
      await createProduct({ name: "Item C", price: 300 });
      await createProduct({ name: "Item A", price: 100 });
      await createProduct({ name: "Item B", price: 200 });

      const response = await request(app).get(`${BASE}?sortBy=price&order=asc`);

      expect(response.body.data.map((p) => p.price)).toEqual([100, 200, 300]);
    });

    test("unknown sortBy or order returns 400", async () => {
      expect((await request(app).get(`${BASE}?sortBy=password`)).statusCode).toBe(400);
      expect((await request(app).get(`${BASE}?order=up`)).statusCode).toBe(400);
    });

    test("isActive filter returns only matching products, and rejects other values", async () => {
      await createProduct({ name: "Active One", isActive: true });
      await createProduct({ name: "Inactive One", isActive: false });

      const active = await request(app).get(`${BASE}?isActive=true`);
      expect(active.body.data.map((p) => p.name)).toEqual(["Active One"]);

      expect((await request(app).get(`${BASE}?isActive=yes`)).statusCode).toBe(400);
    });

    test("pagination returns the right page and totalPages", async () => {
      for (let i = 1; i <= 5; i++) {
        await createProduct({ name: `Paged Item ${i}` });
      }

      const response = await request(app).get(`${BASE}?page=2&limit=2`);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.pagination).toEqual({ total: 5, page: 2, limit: 2, totalPages: 3 });
    });
  });
});
