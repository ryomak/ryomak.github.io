/// <reference types="astro/client" />
/// <reference path="../.astro/types.d.ts" />

declare namespace App {
  interface Locals {
    /** set by src/deck/Deck.astro for the parts of its slides */
    deck?: { source?: string }
  }
}
