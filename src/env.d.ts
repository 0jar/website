/// <reference path="../.astro/types.d.ts" />
interface ImportMetaEnv {
  readonly NEOCITIES?: string;
}

declare namespace App {
  interface Locals {
    lang: import("@/lib/constants").SupportedLanguage;
  }
}
