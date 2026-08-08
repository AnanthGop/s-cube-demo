// Ambient typing for Vite's `import.meta.env`.
//
// Vite substitutes env values by statically replacing the literal
// `import.meta.env.X` in source. That only works when the code reads
// `import.meta.env.X` directly (not via an aliased/destructured variable).
// These declarations let us read it directly with full type-safety instead of
// casting `import.meta`, which previously defeated Vite's replacement and made
// `AI_ENABLED` always false. Kept self-contained (no `vite/client`) on purpose.
interface ImportMetaEnv {
  readonly DEV: boolean;
  readonly PROD: boolean;
  readonly MODE: string;
  readonly BASE_URL: string;
  readonly VITE_ENABLE_AI?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly [key: string]: string | boolean | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
