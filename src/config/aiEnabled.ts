/**
 * Whether the AI PDF-extraction feature (Use AI to read this file) is available.
 *
 * Enabled in local dev (`npm run dev`) automatically, and in any build where
 * `VITE_ENABLE_AI=true` is set at build time. The GitHub Pages workflow injects
 * no env vars, so on the deployed static build this is `false` and the AI
 * buttons are hidden — the feature is local-only by construction.
 */

// Read `import.meta.env` directly (typed via vite-env.d.ts). Vite only performs
// its static env replacement on the literal `import.meta.env.X`; aliasing it to
// a variable defeats that and leaves the value undefined at runtime.
export const AI_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_AI === "true";
