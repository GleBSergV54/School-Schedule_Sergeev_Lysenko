/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SCHEDULE_SOURCE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
