import { test, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

// Start the server and get the app instance
const { app, server } = await import("../server.js");

describe("API Routes Integration Tests", () => {
  // Ensure the server is running before tests
  test.after(() => {
    if (server) server.close();
  });

  describe("Global Error Handler", () => {
    test("returns 400 for malformed JSON body", async () => {
      const response = await request(app)
        .post("/api/profiles/analyze")
        .set("Content-Type", "application/json")
        .send("{ broken json }");

      assert.equal(response.status, 400);
      assert.equal(response.body.error, "Invalid JSON format in request body.");
    });
  });

  describe("POST /api/profiles/analyze", () => {
    test("returns 400 if username is missing", async () => {
      const response = await request(app)
        .post("/api/profiles/analyze")
        .send({});

      assert.equal(response.status, 400);
      assert.equal(response.body.error, "Username is required.");
    });

    test("returns 400 if username is invalid format", async () => {
      const response = await request(app)
        .post("/api/profiles/analyze")
        .send({ username: "invalid--username" });

      assert.equal(response.status, 400);
      assert.equal(response.body.error, "Invalid GitHub username format.");
    });

    test("returns 404 for a GitHub user that does not exist", async () => {
      // Using a highly unlikely username to trigger a 404 from GitHub
      const response = await request(app)
        .post("/api/profiles/analyze")
        .send({ username: "this-user-does-not-exist-12345999" });

      assert.equal(response.status, 404);
      assert.match(response.body.error, /not found/);
    });
  });

  describe("GET /api/profiles/:username", () => {
    test("returns 404 if profile not found in DB", async () => {
      const response = await request(app).get(
        "/api/profiles/unknownuser123456789"
      );

      assert.equal(response.status, 404);
      assert.match(response.body.error, /not found/);
    });
  });
});
