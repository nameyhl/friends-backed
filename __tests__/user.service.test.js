import UserService from "../services/user.service.js";

describe("UserService", () => {
  let userService;

  beforeEach(() => {
    userService = new UserService();
  });

  describe("hashPassword", () => {
    it("should hash password successfully", async () => {
      const password = "password123";
      const hashedPassword = await userService.hashPassword(password);

      expect(hashedPassword).toBeDefined();
      expect(hashedPassword).not.toBe(password);
      expect(hashedPassword.length).toBeGreaterThan(10);
    });
  });

  describe("comparePassword", () => {
    it("should return true when passwords match", async () => {
      const password = "password123";
      const hashedPassword = await userService.hashPassword(password);

      const result = await userService.comparePassword(password, hashedPassword);

      expect(result).toBe(true);
    });

    it("should return false when passwords don't match", async () => {
      const hashedPassword = await userService.hashPassword("password123");

      const result = await userService.comparePassword("wrongpassword", hashedPassword);

      expect(result).toBe(false);
    });
  });
});