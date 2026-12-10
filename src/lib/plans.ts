/**
 * Plan catalogue + feature gating. Used by the pricing section, upgrade
 * dialog, usage meter and every gated control. Billing itself is not wired
 * up yet (see README) — the local plan can be switched in Settings for previews.
 */

export type PlanId = "free" | "pro" | "agency";

export type PlanFeature = { label: string; soon?: boolean };

export type Feature =
  | "allStyles" // storytelling / bold / founder styles
  | "brandVoiceGeneration" // "My Brand Voice" in the studio
  | "persistentDNA" // re-analysis / editing / evolving DNA
  | "performanceIntelligence" // hook/topic/format/style breakdowns + insights
  | "performanceGeneration" // performance-informed generation
  | "scoring"
  | "hookGenerator"
  | "multiProfile"; // multiple brand profiles / client workspaces

export type Plan = {
  id: PlanId;
  name: string;
  blurb: string;
  monthly: number;
  yearly: number; // per month, billed yearly
  generationsPerMonth: number;
  maxVariations: number;
  brandProfiles: number;
  samplesPerProfile: number;
  highlight?: boolean;
  cta: string;
  features: PlanFeature[];
  unlocks: Feature[];
};

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    blurb: "For trying it on your next video.",
    monthly: 0,
    yearly: 0,
    generationsPerMonth: 10,
    maxVariations: 2,
    brandProfiles: 1,
    samplesPerProfile: 5,
    cta: "Start free",
    unlocks: [],
    features: [
      { label: "10 repurposes per month" },
      { label: "LinkedIn posts, X posts & threads" },
      { label: "3 standard writing styles" },
      { label: "Brand Voice preview (up to 5 samples)" },
      { label: "Manual performance tracking" },
      { label: "Quote card visuals" },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    blurb: "For creators and founders posting every week.",
    monthly: 19,
    yearly: 15,
    generationsPerMonth: 150,
    maxVariations: 4,
    brandProfiles: 1,
    samplesPerProfile: 100,
    highlight: true,
    cta: "Upgrade to Pro",
    unlocks: [
      "allStyles",
      "brandVoiceGeneration",
      "persistentDNA",
      "performanceIntelligence",
      "performanceGeneration",
      "scoring",
      "hookGenerator",
    ],
    features: [
      { label: "150 repurposes per month" },
      { label: "Persistent Brand DNA (100 samples)" },
      { label: "Every post written in your voice" },
      { label: "Performance Intelligence & AI insights" },
      { label: "Performance-informed generation" },
      { label: "All 6 styles, 4 variations, hook generator" },
      { label: "Content scoring with suggestions" },
    ],
  },
  {
    id: "agency",
    name: "Agency",
    blurb: "For teams managing multiple brands.",
    monthly: 59,
    yearly: 49,
    generationsPerMonth: 600,
    maxVariations: 6,
    brandProfiles: 10,
    samplesPerProfile: 500,
    cta: "Talk to us",
    unlocks: [
      "allStyles",
      "brandVoiceGeneration",
      "persistentDNA",
      "performanceIntelligence",
      "performanceGeneration",
      "scoring",
      "hookGenerator",
      "multiProfile",
    ],
    features: [
      { label: "Everything in Pro, 600 repurposes" },
      { label: "10 client brand profiles, separate DNA each" },
      { label: "Per-client performance intelligence" },
      { label: "Cross-account insights", soon: true },
      { label: "Team seats & shared library", soon: true },
      { label: "Direct publishing & scheduling", soon: true },
    ],
  },
];

export function getPlan(id: PlanId): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

export function canUse(plan: PlanId, feature: Feature): boolean {
  return getPlan(plan).unlocks.includes(feature);
}

/** Minimum plan that unlocks a feature — used in upgrade copy. */
export function requiredPlan(feature: Feature): Plan {
  return PLANS.find((p) => p.unlocks.includes(feature)) ?? PLANS[1];
}
