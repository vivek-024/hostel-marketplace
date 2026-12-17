import { afterEach, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth";
import {
  detectImageMimeFromBytes,
  StorageConfigError,
  storeListingImage,
  UploadValidationError,
  validateImageBuffer,
} from "@/lib/storage";
import { createListingSchema, registerSchema } from "@/lib/validation";

describe("Password hashing and validation", () => {
  it("hashes passwords with scrypt salt and verifies accurately", () => {
    const hash = hashPassword("CampusSecret#99");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("CampusSecret#99");
    expect(verifyPassword("CampusSecret#99", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
    expect(verifyPassword("CampusSecret#99", "plain-text")).toBe(false);
  });

  it("enforces listing type invariants for free vs rent vs sell", () => {
    const invalidFree = createListingSchema.safeParse({
      title: "Free lamp",
      description: "Clean desk lamp given away for free",
      listingType: "free",
      category: "furniture",
      condition: "good",
      priceInr: 100,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      imageUrl: "/images/samples/desk-lamp.svg",
    });
    expect(invalidFree.success).toBe(false);

    const invalidRent = createListingSchema.safeParse({
      title: "Kettle rental",
      description: "Clean steel kettle for semester rent",
      listingType: "rent",
      category: "appliances",
      condition: "good",
      priceInr: 200,
      rentalPeriod: null,
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
      imageUrl: "/images/samples/electric-kettle.svg",
    });
    expect(invalidRent.success).toBe(false);

    const validRegister = registerSchema.safeParse({
      name: "Aarav",
      email: "AARAV@CAMPUS.EDU",
      password: "Password123",
      campus: "North Campus",
      hostelBlock: "Hostel A (Cedar)",
    });
    expect(validRegister.success).toBe(true);
    if (validRegister.success) {
      expect(validRegister.data.email).toBe("aarav@campus.edu");
    }
  });
});

describe("Image upload validation and production storage guard", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    vi.unstubAllEnvs();
    process.env = { ...originalEnv };
  });

  it("accepts valid PNG magic bytes and rejects spoofed headers", () => {
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectImageMimeFromBytes(validPng)).toBe("image/png");
    expect(validateImageBuffer(validPng, "image/png")).toEqual({
      mimeType: "image/png",
      ext: "png",
    });

    const fakePng = new TextEncoder().encode("<script>alert(1)</script>");
    expect(() => validateImageBuffer(fakePng, "image/png")).toThrow(
      UploadValidationError
    );
  });

  it("rejects ephemeral local storage in production without BLOB_READ_WRITE_TOKEN", async () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);

    await expect(
      storeListingImage({
        bytes: validPng,
        declaredMime: "image/png",
        userId: "user-1",
      })
    ).rejects.toThrow(StorageConfigError);
  });
});
