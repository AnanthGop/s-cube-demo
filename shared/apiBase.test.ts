import { describe, expect, it } from "vitest";
import { absoluteApiUrl, apiUrl, resolveApiBaseUrl } from "./apiBase";

describe("API base URL helpers", () => {
  it("defaults to the current browser hostname on the backend port", () => {
    expect(resolveApiBaseUrl({ hostname: "192.168.1.10" })).toBe(
      "http://192.168.1.10:3002/api",
    );
  });

  it("uses the explicit Vite API base override when provided", () => {
    expect(
      resolveApiBaseUrl({
        hostname: "192.168.1.10",
        envApiBaseUrl: "http://10.0.0.5:3002/api/",
      }),
    ).toBe("http://10.0.0.5:3002/api");
  });

  it("joins API paths without duplicate slashes", () => {
    expect(apiUrl("/auth/login", "http://192.168.1.10:3002/api")).toBe(
      "http://192.168.1.10:3002/api/auth/login",
    );
  });

  it("converts relative backend URLs to network-safe absolute URLs", () => {
    expect(
      absoluteApiUrl(
        "/api/investments/attachments/1/download",
        "http://192.168.1.10:3002/api",
      ),
    ).toBe("http://192.168.1.10:3002/api/investments/attachments/1/download");
  });

  it("leaves already absolute URLs unchanged", () => {
    expect(
      absoluteApiUrl(
        "http://files.example.test/api/investments/attachments/1/download",
        "http://192.168.1.10:3002/api",
      ),
    ).toBe("http://files.example.test/api/investments/attachments/1/download");
  });
});
