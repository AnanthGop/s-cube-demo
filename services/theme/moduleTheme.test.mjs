import assert from "node:assert/strict";
import {
  getModuleMainSurfaceStyle,
  getModuleTheme,
  getModuleSidebarStyle,
  getModuleThemeStyle,
  isMacOSPlatform,
} from "./moduleTheme.js";

{
  const accountingTheme = getModuleTheme("ACCOUNTING", {
    platform: { platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  });
  assert.equal(accountingTheme.enabled, true);
  assert.equal(
    accountingTheme.gradient,
    "linear-gradient(135deg, #075985 0%, #0e7490 48%, #14b8a6 100%)",
  );
  console.log("PASS returns the blue-green accounting gradient theme");
}

{
  const accountingTheme = getModuleTheme("ACCOUNTING", {
    platform: { platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  });
  assert.equal(accountingTheme.key, "accounting-macos-soft-blue-green");
  assert.equal(
    accountingTheme.gradient,
    "linear-gradient(135deg, #075985 0%, #0e7490 46%, #f0fdfa 100%)",
  );
  assert.equal(
    accountingTheme.sidebarGradient,
    "linear-gradient(180deg, #075985 0%, #0f766e 100%)",
  );
  assert.equal(
    accountingTheme.mainSurfaceGradient,
    "linear-gradient(135deg, #ecfeff 0%, #f0fdfa 58%, #ffffff 100%)",
  );
  console.log("PASS returns a softer blue-green accounting theme on macOS");
}

{
  const accountingTheme = getModuleTheme("ACCOUNTING", {
    platform: { platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  });
  assert.equal(accountingTheme.key, "accounting-blue-green");
  assert.equal(
    accountingTheme.gradient,
    "linear-gradient(135deg, #075985 0%, #0e7490 48%, #14b8a6 100%)",
  );
  console.log("PASS keeps the stronger accounting theme off macOS");
}

{
  const accountingTheme = getModuleTheme("ACCOUNTING", {
    accountingMacosSoftThemeEnabled: false,
    platform: { platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  });
  assert.equal(accountingTheme.key, "accounting-blue-green");
  console.log("PASS can revert macOS accounting to the original theme with one flag");
}

{
  const defaultTheme = getModuleTheme("BUDGET");
  assert.equal(defaultTheme.enabled, false);
  assert.deepEqual(getModuleThemeStyle(defaultTheme), undefined);
  console.log("PASS keeps non-accounting modules on the default theme");
}

{
  assert.deepEqual(getModuleThemeStyle(getModuleTheme("ACCOUNTING", {
    platform: { platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  })), {
    background: "linear-gradient(135deg, #075985 0%, #0e7490 48%, #14b8a6 100%)",
  });
  console.log("PASS builds the inline gradient style for enabled themes");
}

{
  assert.deepEqual(getModuleSidebarStyle(getModuleTheme("ACCOUNTING", {
    platform: { platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  })), {
    background: "linear-gradient(180deg, #075985 0%, #0f766e 48%, #059669 100%)",
  });
  console.log("PASS builds the accounting sidebar gradient style");
}

{
  assert.deepEqual(getModuleMainSurfaceStyle(getModuleTheme("ACCOUNTING", {
    platform: { platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  })), {
    background:
      "linear-gradient(135deg, #ecfeff 0%, #d1fae5 38%, #f0fdfa 72%, #ffffff 100%)",
  });
  console.log("PASS builds the light accounting main surface gradient");
}

{
  const adminTheme = getModuleTheme("ADMIN");
  assert.equal(adminTheme.key, "admin-blue-green");
  assert.equal(
    adminTheme.gradient,
    "linear-gradient(109.6deg, #075985 11.2%, #0f766e 60%, #14b8a6 100.2%)",
  );
  assert.equal(
    adminTheme.mainSurfaceGradient,
    "linear-gradient(135deg, #ecfeff 0%, #f0fdfa 45%, #ffffff 100%)",
  );
  console.log("PASS returns a blue-green admin theme");
}

{
  const investmentsTheme = getModuleTheme("INVESTMENTS", {
    platform: { platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  });
  assert.equal(investmentsTheme.key, "investments-macos-soft-blue");
  assert.equal(
    investmentsTheme.gradient,
    "linear-gradient(135deg, #075985 0%, #0e7490 48%, #f8fafc 100%)",
  );
  assert.equal(
    investmentsTheme.sidebarGradient,
    "linear-gradient(180deg, #075985 0%, #0f766e 100%)",
  );
  assert.equal(
    investmentsTheme.mainSurfaceGradient,
    "linear-gradient(135deg, #eef8fb 0%, #f8fafc 58%, #ffffff 100%)",
  );
  console.log("PASS returns a softer investments theme on macOS");
}

{
  const investmentsTheme = getModuleTheme("INVESTMENTS", {
    platform: { platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  });
  assert.equal(investmentsTheme.key, "investments-radial-blue");
  assert.equal(
    investmentsTheme.gradient,
    "radial-gradient(circle farthest-corner at 10% 20%, rgba(0,105,148,1) 15.6%, rgba(0,163,217,1) 51.9%, rgba(0,194,226,1) 81%)",
  );
  console.log("PASS keeps the original investments theme off macOS");
}

{
  const investmentsTheme = getModuleTheme("INVESTMENTS", {
    investmentsMacosSoftThemeEnabled: false,
    platform: { platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  });
  assert.equal(investmentsTheme.key, "investments-radial-blue");
  console.log("PASS can revert macOS investments to the original theme with one flag");
}

{
  assert.equal(isMacOSPlatform({ platform: "MacIntel", userAgent: "" }), true);
  assert.equal(isMacOSPlatform({ platform: "", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)" }), true);
  assert.equal(isMacOSPlatform({ platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0)" }), false);
  console.log("PASS detects macOS platform inputs without relying on the host OS");
}
