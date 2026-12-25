/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __BUILD_COMMIT__: string;

interface ImportMetaEnv {
  readonly VITE_OPENROUTER_API_KEY?: string;
  readonly VITE_OPENROUTER_MODEL?: string;
  readonly VITE_OPENROUTER_FALLBACK_MODEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
