import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../app";

describe("EnterpriseX Auth — Signup, Login, Me & Logout", () => {
  it("registers a new user, blocks duplicate email with 409, and rejects unregistered login with 401", async () => {
    const email = `signup-${Date.now()}@enterprisex.io`;
    const password = "StrongPassword#2026";

    // Unregistered user cannot log in
    const unregLogin = await request(app).post("/api/v1/auth/login").send({
      email,
      password,
    });
    expect(unregLogin.status).toBe(401);
    expect(unregLogin.body.error.code).toBe("INVALID_CREDENTIALS");

    // Signup succeeds and omits passwordHash
    const signupRes = await request(app).post("/api/v1/auth/signup").send({
      fullName: "Ava Sterling",
      email,
      password,
      role: "finance",
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.data.user.email).toBe(email);
    expect(signupRes.body.data.user.role).toBe("finance");
    expect(signupRes.body.data.user.passwordHash).toBeUndefined();

    // Duplicate signup returns 409 Conflict
    const dupRes = await request(app).post("/api/v1/auth/signup").send({
      fullName: "Ava Duplicate",
      email,
      password,
      role: "finance",
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("EMAIL_ALREADY_EXISTS");

    // Registered user login succeeds
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email,
      password,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.user.fullName).toBe("Ava Sterling");

    const token = loginRes.body.data.accessToken as string;

    // GET /api/v1/auth/me returns profile
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(email);
    expect(meRes.body.data.user.role).toBe("finance");

    // Logout revokes token & clears cookies
    const logoutRes = await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);
    const setCookies = logoutRes.headers["set-cookie"] ?? [];
    expect(
      Array.isArray(setCookies) &&
        setCookies.some((c: string) => c.includes("enterprisex_token=;"))
    ).toBe(true);

    // Revoked token cannot access /auth/me
    const afterLogoutMe = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(afterLogoutMe.status).toBe(401);
  });

  it("normalizes role casing on signup and supports login + /auth/me", async () => {
    const email = "ashwinikumar7688@gmail.com";
    const password = "StrongPassword#2026";

    const signupRes = await request(app).post("/api/v1/auth/signup").send({
      fullName: "Ashwini Kumar",
      email,
      password,
      role: "Finance",
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.data.user.role).toBe("finance");

    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email,
      password,
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.accessToken as string;

    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.fullName).toBe("Ashwini Kumar");
    expect(meRes.body.data.user.email).toBe(email);
    expect(meRes.body.data.user.role).toBe("finance");
  });
});
