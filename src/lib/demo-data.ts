/**
 * Illustrative data for features whose backends don't exist yet
 * (analytics, connected accounts). Every screen that renders this MUST show
 * a <DemoBadge /> so it is never mistaken for real performance data.
 */

export const DEMO_ANALYTICS = {
  periodLabel: "Last 30 days",
  totals: [
    { label: "Impressions", value: "48.2k", delta: "+18%" },
    { label: "Engagement rate", value: "4.6%", delta: "+0.9 pt" },
    { label: "Followers gained", value: "312", delta: "+41%" },
    { label: "Posts published", value: "14", delta: "+4" },
  ],
  /** Daily impressions, oldest → newest */
  series: [
    820, 940, 1100, 870, 1320, 1580, 1210, 990, 1450, 1720, 1690, 1240, 1110, 1980, 2240, 1870, 1520, 1760, 2050, 2380,
    2110, 1790, 1940, 2460, 2720, 2310, 2050, 2280, 2610, 2890,
  ],
  byPlatform: [
    { platform: "linkedin" as const, impressions: 31200, engagement: 5.1, posts: 8 },
    { platform: "x" as const, impressions: 17000, engagement: 3.7, posts: 6 },
  ],
  topPosts: [
    {
      platform: "linkedin" as const,
      text: "I spent two years building an audience of 40,000 people. It brought in 11 customers.",
      impressions: "12.4k",
      engagement: "6.8%",
      style: "Storytelling",
    },
    {
      platform: "x" as const,
      text: "90 minutes. 1 problem. 0 tabs. Two blocks a day roughly doubled my output.",
      impressions: "6.1k",
      engagement: "4.2%",
      style: "Bold",
    },
    {
      platform: "linkedin" as const,
      text: "Your first 100 customers won’t come from content. They’ll come from conversations.",
      impressions: "5.3k",
      engagement: "5.5%",
      style: "Educational",
    },
  ],
  insights: [
    "Story-led LinkedIn posts earned 2.1× the engagement of list posts.",
    "Hooks with a number outperformed hooks without one in 7 of 9 posts.",
    "Tuesday and Thursday mornings were your strongest publishing slots.",
  ],
  themes: [
    { theme: "Customer conversations", count: 6 },
    { theme: "Focus & deep work", count: 4 },
    { theme: "Building in public", count: 3 },
    { theme: "Pricing", count: 2 },
  ],
};
