import { z } from "zod";
import { TYPE_PROFILES, type TypeProfileId } from "../core/TypeSystem";
import { buildDesignPalette, type GeneratedDesignPalette, type HarmonyMode } from "./ColorScience";

export const BrandArchetypeSchema = z.enum([
  "sample-church",
  "swiss-atelier",
  "linear-tech",
  "conference-summit",
  "risograph-zine",
]);
export type BrandArchetypeId = z.infer<typeof BrandArchetypeSchema>;

export interface BrandProfileSpec {
  id: BrandArchetypeId;
  name: string;
  tagline: string;
  location: string;
  domain: string;
  qrUrl: string;
  seedHex: string;
  accentHex?: string;
  harmony: HarmonyMode;
  typeProfile: TypeProfileId;
  defaultMode: "light" | "dark";
}

export const BRAND_PROFILES: Record<BrandArchetypeId, BrandProfileSpec> = {
  "sample-church": {
    id: "sample-church",
    name: "Your Church",
    tagline: "SACRED TEACHING · LITURGY · COMMUNITY",
    location: "YOUR CITY, ST",
    domain: "yourchurch.org",
    qrUrl: "https://yourchurch.org/connect",
    seedHex: "#c8461c",
    accentHex: "#e6be6a",
    harmony: "editorial-warm",
    typeProfile: "sacred-cinema",
    defaultMode: "dark",
  },
  "swiss-atelier": {
    id: "swiss-atelier",
    name: "Müller & Co. Design Atelier",
    tagline: "INTERNATIONAL TYPOGRAPHIC ARCHITECTURE",
    location: "ZÜRICH · NEW YORK",
    domain: "atelier-grid.ch",
    qrUrl: "https://atelier-grid.ch/exhibition",
    seedHex: "#d8341b",
    accentHex: "#181817",
    harmony: "swiss-stark",
    typeProfile: "modern-swiss",
    defaultMode: "light",
  },
  "linear-tech": {
    id: "linear-tech",
    name: "Aether Compute",
    tagline: "DETERMINISTIC SPATIAL WORKFLOWS",
    location: "SAN FRANCISCO · RELEASE 4.0",
    domain: "aether.dev",
    qrUrl: "https://aether.dev/launch",
    seedHex: "#5b67d6",
    accentHex: "#66d9e8",
    harmony: "split-complementary",
    typeProfile: "modern-swiss",
    defaultMode: "dark",
  },
  "conference-summit": {
    id: "conference-summit",
    name: "Builders & Makers Forum",
    tagline: "ANNUAL LEADERSHIP & CRAFT GATHERING",
    location: "OCTOBER 14–16 · CAPITAL CITY",
    domain: "buildersforum.org",
    qrUrl: "https://buildersforum.org/register",
    seedHex: "#1d5c4b",
    accentHex: "#dfa855",
    harmony: "editorial-warm",
    typeProfile: "woodcut-press",
    defaultMode: "light",
  },
  "risograph-zine": {
    id: "risograph-zine",
    name: "Field Notes Press",
    tagline: "INDEPENDENT PRINT · ESSAYS · MONOGRAPHS",
    location: "ISSUE NO. 14 · LIMITED EDITION",
    domain: "fieldnotes.press",
    qrUrl: "https://fieldnotes.press/issue-14",
    seedHex: "#2046d4",
    accentHex: "#eb4c3b",
    harmony: "complementary",
    typeProfile: "editorial-exegesis",
    defaultMode: "light",
  },
};

export function resolveBrandTokens(brandId: BrandArchetypeId = "swiss-atelier"): {
  spec: BrandProfileSpec;
  palette: GeneratedDesignPalette;
  fonts: (typeof TYPE_PROFILES)[TypeProfileId];
} {
  const spec = BRAND_PROFILES[brandId] ?? BRAND_PROFILES["swiss-atelier"];
  const palette = buildDesignPalette(spec.seedHex, spec.harmony, spec.accentHex);
  const fonts = TYPE_PROFILES[spec.typeProfile];
  return { spec, palette, fonts };
}
