import type { ContentAnalysis, GenerationResult, SourcePlatform } from "./types";

/**
 * Hand-written sample transformations used by the marketing demo and the
 * studio's "Try a sample" path. The creators and videos are fictional and the
 * UI always labels this content as a sample — it is never presented as live
 * AI output.
 */

export type SampleSource = {
  key: string;
  platform: SourcePlatform;
  kindLabel: string;
  url: string;
  title: string;
  creator: string;
  duration: string;
  /** Visual theme for the illustrated thumbnail. */
  thumb: { bg: string; fg: string; caption: string };
  transcriptExcerpt: string;
  transcript: string;
  analysis: ContentAnalysis;
  result: GenerationResult;
  hooks: string[];
};

const FOUNDER_TRANSCRIPT = `For two years I thought my problem was distribution. I posted every day. I grew to about forty thousand followers. And when I finally sat down and counted, that audience had turned into eleven paying customers. Eleven.

So I tried something I'd been avoiding. I started booking twenty-minute calls with anyone who signed up. No pitch. I'd just ask, "What were you trying to do when you found us?" And the answers completely rewrote our roadmap.

Then I started writing content using their exact words. Not my positioning — theirs. Funny thing: engagement actually went down. But signups tripled.

I also called every single person who churned. Those were the most honest product conversations I've ever had.

Four months later we had a hundred customers. And the lesson for me was: I didn't have a distribution problem. I had a listening problem. Followers tell you what's entertaining. Customers tell you what's valuable.`;

const DESIGN_TRANSCRIPT = `Okay, the rule that fixed my focus as a designer: ninety minutes, one problem, zero tabs. That's it.

Before, I'd open Figma, then Slack, then a reference board, then my email, and two hours later I'd have moved three rectangles.

Now I block ninety minutes, I write the one question I'm answering on a sticky note, and I close everything that isn't the file. When I get stuck I sketch on paper instead of opening Pinterest.

I do two of these blocks a day — that's it. Everything else is meetings and admin. My output roughly doubled, and honestly the work is better, because I'm actually thinking instead of collecting.`;

export const SAMPLES: SampleSource[] = [
  {
    key: "founder",
    platform: "youtube",
    kindLabel: "YouTube video",
    url: "https://www.youtube.com/watch?v=sample000001",
    title: "I wasted 2 years chasing followers. Here’s what actually grew my startup.",
    creator: "Maya Lin · Small Bets Studio",
    duration: "14:32",
    thumb: { bg: "#2b4b38", fg: "#e9efe5", caption: "40k followers. 11 customers." },
    transcriptExcerpt:
      "“…I grew to about forty thousand followers. And when I finally sat down and counted, that audience had turned into eleven paying customers. Eleven…”",
    transcript: FOUNDER_TRANSCRIPT,
    analysis: {
      mainTopic: "Why early founders should optimise for customer conversations, not audience size",
      summary:
        "A founder explains how 40k followers produced only 11 customers, and how weekly customer calls, customer-language content and churn interviews produced 100 customers in four months.",
      keyTakeaways: [
        "Audience size is a vanity metric for early-stage startups.",
        "Short, pitch-free customer calls reshape the roadmap.",
        "Content written in customers’ own words converts better, even with lower engagement.",
        "Churned users give the most honest product feedback.",
      ],
      insights: [
        "Engagement and conversion can move in opposite directions.",
        "One open question — “What were you trying to do when you found us?” — did the heavy lifting.",
      ],
      quotes: [
        "I didn’t have a distribution problem. I had a listening problem.",
        "Followers tell you what’s entertaining. Customers tell you what’s valuable.",
      ],
      hooks: [
        "40,000 followers. 11 customers.",
        "Engagement went down. Signups tripled.",
        "I didn’t have a distribution problem.",
      ],
      targetAudience: "Early-stage founders and indie builders who create content",
      tone: "Candid, reflective, practical",
      sentiment: "positive",
    },
    result: {
      linkedin: [
        {
          id: "li-founder-1",
          angle: "Personal story",
          hook: "I spent two years building an audience of 40,000 people.\nIt brought in 11 customers.",
          body: `Then I closed 100 customers in four months — by doing the one thing I’d been avoiding.

I talked to people. One at a time.

Here’s what changed:

→ I booked 20-minute calls with every new signup. No pitch, one question: “What were you trying to do when you found us?”
→ I rewrote my content using their exact words instead of my positioning.
→ I called every customer who churned. Best product feedback I’ve ever had.

Funny thing: engagement went down. Signups tripled.

The uncomfortable lesson:
I didn’t have a distribution problem. I had a listening problem.

Followers tell you what’s entertaining.
Customers tell you what’s valuable.

If you’re early, your next 10 conversations will teach you more than your next 10,000 impressions.

What’s the one customer conversation that changed how you see your product?`,
          hashtags: ["founders", "startups", "customerdiscovery"],
        },
        {
          id: "li-founder-2",
          angle: "Playbook",
          hook: "Your first 100 customers won’t come from content.\nThey’ll come from conversations.",
          body: `A founder I follow learned this the expensive way: 40k followers, 11 customers.

Here’s the 3-part playbook that got her to 100 customers in four months:

1. The 20-minute call
Every new signup gets invited. No demo, no pitch. Ask: “What were you trying to do when you found us?”

2. Steal their words
Write posts, landing pages and emails using the exact phrases customers use. Expect lower engagement and higher conversion.

3. Interview every churn
People who leave have nothing to gain by being polite. That’s what makes their feedback valuable.

Content still matters. But it works best downstream of listening, not instead of it.

Which of these are you skipping right now?`,
          hashtags: ["startups", "growth"],
        },
      ],
      x: [
        {
          id: "x-founder-1",
          angle: "Thread",
          posts: [
            "I spent 2 years growing to 40k followers.\n\nIt got me 11 customers.\n\nThen I got 100 customers in 4 months doing something far less glamorous:",
            "I booked 20-minute calls with every signup.\n\nNo pitch. One question:\n“What were you trying to do when you found us?”\n\nThe answers rewrote my roadmap.",
            "Then I wrote content using customers’ exact words.\n\nNot my positioning. Theirs.\n\nEngagement dropped. Signups tripled.",
            "I called every user who churned.\n\nMost honest product feedback I’ve ever had. They have zero reason to be polite.",
            "The lesson:\n\nI didn’t have a distribution problem.\nI had a listening problem.\n\nFollowers tell you what’s entertaining. Customers tell you what’s valuable.",
          ],
        },
        {
          id: "x-founder-2",
          angle: "Single post",
          posts: [
            "40k followers got me 11 customers.\n\n20-minute customer calls got me 100.\n\nI didn’t have a distribution problem. I had a listening problem.",
          ],
        },
      ],
      visual: {
        type: "quote-card",
        headline: "I didn’t have a distribution problem. I had a listening problem.",
        supportingText: "Maya Lin · Small Bets Studio",
        rationale: "The line is the emotional turn of the post and works as a standalone, shareable takeaway.",
      },
    },
    hooks: [
      "40,000 followers. 11 customers. Here’s what I got wrong.",
      "Engagement went down. Signups tripled. Let me explain.",
      "I didn’t have a distribution problem. I had a listening problem.",
      "The most useful question I ask new customers has nine words.",
      "Stop posting for a week. Book ten calls instead.",
      "Churned customers are the most honest people you’ll ever talk to.",
      "Your audience is not your market.",
      "Two years of daily posting taught me less than four months of calls.",
    ],
  },
  {
    key: "design",
    platform: "instagram",
    kindLabel: "Instagram Reel",
    url: "https://www.instagram.com/reel/SAMPLEreel01/",
    title: "The 90-minute rule that doubled my design output",
    creator: "@noor.designs",
    duration: "0:58",
    thumb: { bg: "#d8cfbb", fg: "#242a25", caption: "90 min. 1 problem. 0 tabs." },
    transcriptExcerpt:
      "“…ninety minutes, one problem, zero tabs. That’s it. Before, I’d open Figma, then Slack, then a reference board…”",
    transcript: DESIGN_TRANSCRIPT,
    analysis: {
      mainTopic: "A simple deep-work rule for designers: 90 minutes, one problem, no tabs",
      summary:
        "A designer describes replacing tab-hopping with two daily 90-minute focus blocks, each scoped to a single written question, roughly doubling output.",
      keyTakeaways: [
        "Scope each focus block to one written question.",
        "Close everything that isn’t the working file.",
        "Sketch on paper when stuck instead of browsing for inspiration.",
        "Two deep blocks a day is enough.",
      ],
      insights: ["Collecting references can masquerade as thinking."],
      quotes: ["Ninety minutes, one problem, zero tabs.", "I’m actually thinking instead of collecting."],
      hooks: ["90 minutes. 1 problem. 0 tabs.", "Two hours, three rectangles."],
      targetAudience: "Designers and creative professionals",
      tone: "Casual, practical, self-aware",
      sentiment: "positive",
    },
    result: {
      linkedin: [
        {
          id: "li-design-1",
          angle: "Practical rule",
          hook: "My focus rule as a designer fits on a sticky note:\n90 minutes. 1 problem. 0 tabs.",
          body: `I used to open Figma, then Slack, then a reference board, then email.
Two hours later I’d moved three rectangles.

Now every focus block works like this:

• Write the one question I’m answering on a sticky note
• Close everything that isn’t the file
• Stuck? Sketch on paper. Don’t open Pinterest.

Two of these blocks a day. Meetings and admin get the rest.

My output roughly doubled — and the work got better, because I’m thinking instead of collecting.

What’s your rule for protecting deep work?`,
          hashtags: ["design", "productivity"],
        },
      ],
      x: [
        {
          id: "x-design-1",
          angle: "Single post",
          posts: [
            "My design focus rule:\n\n90 minutes\n1 problem (written on a sticky note)\n0 tabs\n\nStuck? Paper, not Pinterest.\n\nTwo blocks a day roughly doubled my output.",
          ],
        },
      ],
      visual: {
        type: "quote-card",
        headline: "90 minutes. One problem. Zero tabs.",
        supportingText: "@noor.designs",
        rationale: "A memorable, rule-shaped line that people save and share.",
      },
    },
    hooks: [
      "90 minutes. 1 problem. 0 tabs.",
      "Two hours of work. Three rectangles moved.",
      "You’re not researching. You’re collecting.",
      "The sticky note that doubled my output.",
      "Designers: close Pinterest. Open a pencil.",
    ],
  },
];

export function getSample(key: string): SampleSource {
  return SAMPLES.find((s) => s.key === key) ?? SAMPLES[0];
}
