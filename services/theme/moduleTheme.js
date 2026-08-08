export const ACCOUNTING_BLUE_GREEN_THEME_ENABLED = true;
export const ACCOUNTING_MACOS_SOFT_THEME_ENABLED = true;

const DEFAULT_MODULE_THEME = Object.freeze({
  key: "default",
  enabled: false,
  gradient: "",
});

const ACCOUNTING_BLUE_GREEN_THEME = Object.freeze({
  key: "accounting-blue-green",
  enabled: ACCOUNTING_BLUE_GREEN_THEME_ENABLED,
  gradient: "linear-gradient(135deg, #075985 0%, #0e7490 48%, #14b8a6 100%)",
  sidebarGradient: "linear-gradient(180deg, #075985 0%, #0f766e 48%, #059669 100%)",
  mainSurfaceGradient:
    "linear-gradient(135deg, #ecfeff 0%, #d1fae5 38%, #f0fdfa 72%, #ffffff 100%)",
});

const ACCOUNTING_MACOS_SOFT_THEME = Object.freeze({
  key: "accounting-macos-soft-blue-green",
  enabled: ACCOUNTING_BLUE_GREEN_THEME_ENABLED,
  gradient: "linear-gradient(135deg, #075985 0%, #0e7490 46%, #f0fdfa 100%)",
  sidebarGradient: "linear-gradient(180deg, #075985 0%, #0f766e 100%)",
  mainSurfaceGradient: "linear-gradient(135deg, #ecfeff 0%, #f0fdfa 58%, #ffffff 100%)",
});

// User-supplied gradient — bold version for the ADMIN top-tab pill, sidebar
// ("admin menu"), and form ribbon headers.
const ADMIN_GRADIENT =
  "linear-gradient(109.6deg, #075985 11.2%, #0f766e 60%, #14b8a6 100.2%)";

// Form-page canvas for the Admin module.
// Keep sidebar/header bold, but make the content area calm and neutral so
// cards/tables stay readable and don't fight the accent gradient.
const ADMIN_GRADIENT_SOFT =
  "linear-gradient(135deg, #ecfeff 0%, #f0fdfa 45%, #ffffff 100%)";

const ADMIN_THEME = Object.freeze({
  key: "admin-blue-green",
  enabled: true,
  gradient: ADMIN_GRADIENT,
  sidebarGradient: ADMIN_GRADIENT,
  mainSurfaceGradient: ADMIN_GRADIENT_SOFT,
});

export const INVESTMENTS_MACOS_SOFT_THEME_ENABLED = true;

const INVESTMENTS_ORIGINAL_THEME = Object.freeze({
  key: "investments-radial-blue",
  enabled: true,
  gradient:
    "radial-gradient(circle farthest-corner at 10% 20%, rgba(0,105,148,1) 15.6%, rgba(0,163,217,1) 51.9%, rgba(0,194,226,1) 81%)",
  sidebarGradient:
    "radial-gradient(circle farthest-corner at 10% 20%, rgba(0,105,148,1) 15.6%, rgba(0,163,217,1) 51.9%, rgba(0,194,226,1) 81%)",
  mainSurfaceGradient:
    "radial-gradient(circle farthest-corner at 10% 20%, rgba(0,105,148,0.14) 15.6%, rgba(0,163,217,0.11) 51.9%, rgba(0,194,226,0.09) 81%)",
});

const INVESTMENTS_MACOS_SOFT_THEME = Object.freeze({
  key: "investments-macos-soft-blue",
  enabled: true,
  gradient: "linear-gradient(135deg, #075985 0%, #0e7490 48%, #f8fafc 100%)",
  sidebarGradient: "linear-gradient(180deg, #075985 0%, #0f766e 100%)",
  mainSurfaceGradient: "linear-gradient(135deg, #eef8fb 0%, #f8fafc 58%, #ffffff 100%)",
});

const getRuntimePlatform = () => {
  const nav = globalThis?.navigator;
  return {
    platform: nav?.platform || "",
    userAgent: nav?.userAgent || "",
  };
};

export const isMacOSPlatform = (platformInfo = getRuntimePlatform()) => {
  const platform = String(platformInfo?.platform || "");
  const userAgent = String(platformInfo?.userAgent || "");
  return /mac/i.test(platform) || /macintosh|mac os x/i.test(userAgent);
};

const getInvestmentsTheme = ({
  investmentsMacosSoftThemeEnabled = INVESTMENTS_MACOS_SOFT_THEME_ENABLED,
  platform,
} = {}) => {
  // Keep the original radial theme one flag away for quick visual rollback.
  if (investmentsMacosSoftThemeEnabled && isMacOSPlatform(platform)) {
    return INVESTMENTS_MACOS_SOFT_THEME;
  }
  return INVESTMENTS_ORIGINAL_THEME;
};

const getAccountingTheme = ({
  accountingMacosSoftThemeEnabled = ACCOUNTING_MACOS_SOFT_THEME_ENABLED,
  platform,
} = {}) => {
  // Keep the stronger theme one flag away for quick visual rollback.
  if (accountingMacosSoftThemeEnabled && isMacOSPlatform(platform)) {
    return ACCOUNTING_MACOS_SOFT_THEME;
  }
  return ACCOUNTING_BLUE_GREEN_THEME;
};

export const getModuleTheme = (moduleId, options) => {
  const normalized = String(moduleId || "").trim().toUpperCase();
  if (
    ACCOUNTING_BLUE_GREEN_THEME_ENABLED &&
    normalized === "ACCOUNTING"
  ) {
    return getAccountingTheme(options);
  }
  if (normalized === "INVESTMENTS") {
    return getInvestmentsTheme(options);
  }
  if (normalized === "ADMIN") {
    return ADMIN_THEME;
  }
  return DEFAULT_MODULE_THEME;
};

export const getModuleThemeStyle = (theme) => {
  if (!theme?.enabled || !theme.gradient) return undefined;
  return { background: theme.gradient };
};

export const getModuleSidebarStyle = (theme) => {
  if (!theme?.enabled || !theme.sidebarGradient) return undefined;
  return { background: theme.sidebarGradient };
};

export const getModuleMainSurfaceStyle = (theme) => {
  if (!theme?.enabled || !theme.mainSurfaceGradient) return undefined;
  return { background: theme.mainSurfaceGradient };
};
