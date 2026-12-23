/**
 * Deterministic content scoring. Runs instantly on every edit, costs nothing,
 * and explains *why* — each dimension carries a note and the report includes
 * concrete suggestions. (An LLM-graded score can be layered on later.)
 */

export type ScoreDimension = {
  key: "hook" | "readability" | "structure" | "engagement" | "fit";
  label: string;
  score: number; // 0–100
  note: string;
};

export type ScoreReport = {
  overall: number;
  dimensions: ScoreDimension[];
  suggestions: string[];
};

const GENERIC_OPENERS = [
  /^in today'?s/i,
  /^i'?m (so )?(excited|thrilled|humbled|delighted)/i,
  /^let'?s talk about/i,
  /^have you ever wondered/i,
  /^in a world/i,
  /^as an? /i,
  /^here'?s the thing/i,
];

const CLICHES = [
  "game-changer",
  "game changer",
  "unlock",
  "leverage",
  "synergy",
  "in today's fast-paced",
  "delve",
  "dive deep",
  "revolutionize",
  "cutting-edge",
  "seamless",
];

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

function sentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
}

function words(text: string) {
  return text.match(/[A-Za-z0-9’']+/g) ?? [];
}

function syllables(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

/** Flesch reading ease (0 hard – 100 easy). */
export function readingEase(text: string) {
  const ws = words(text);
  const ss = Math.max(1, sentences(text).length);
  if (!ws.length) return 0;
  const syl = ws.reduce((a, w) => a + syllables(w), 0);
  return 206.835 - 1.015 * (ws.length / ss) - 84.6 * (syl / ws.length);
}

function scoreHook(hook: string, notes: string[], tips: string[], previewLimit: number) {
  let s = 70;
  const firstLine = hook.split("\n")[0] ?? "";
  const wc = words(hook).length;

  if (!hook.trim()) {
    tips.push("Add an opening line — it’s the only thing most people read before deciding to stop scrolling.");
    return { score: 10, note: "No hook yet" };
  }
  if (hook.length > previewLimit) {
    s -= 20;
    tips.push(
      `Your hook is ${hook.length} characters; the feed preview cuts off around ${previewLimit}. Tighten it so the turn lands before “…see more”.`,
    );
  } else s += 8;
  if (/\d/.test(hook)) s += 10;
  else tips.push("Hooks with a concrete number or specific detail (time, money, count) tend to stop the scroll. Can you add one?");
  if (GENERIC_OPENERS.some((r) => r.test(firstLine))) {
    s -= 25;
    tips.push("The opening reads like a generic intro. Start with the most surprising fact or the tension instead.");
  }
  if (wc <= 18) s += 6;
  if (/\n/.test(hook.trim()) || /[.?!]\s+\S/.test(hook)) s += 6; // two-beat hook (setup → turn)

  const score = clamp(s);
  return {
    score,
    note: score >= 80 ? "Specific and scroll-stopping" : score >= 60 ? "Clear, could be sharper" : "Likely to be scrolled past",
  };
}

function scoreReadability(text: string, tips: string[]) {
  const ease = readingEase(text);
  const ss = sentences(text);
  const avg = ss.length ? words(text).length / ss.length : 0;
  let s = clamp(ease + 10);
  const long = ss.filter((x) => words(x).length > 28);
  if (long.length) {
    s -= Math.min(20, long.length * 6);
    tips.push(`${long.length} sentence${long.length > 1 ? "s run" : " runs"} past 28 words. Split ${long.length > 1 ? "them" : "it"} — short sentences read faster on mobile.`);
  }
  const cliches = CLICHES.filter((c) => text.toLowerCase().includes(c));
  if (cliches.length) {
    s -= 10;
    tips.push(`Replace “${cliches[0]}” with plain language — it’s a phrase readers associate with generic AI copy.`);
  }
  const ws = words(text);
  const sylPerWord = ws.length ? ws.reduce((a, w) => a + syllables(w), 0) / ws.length : 0;
  const grade = Math.max(3, Math.round(0.39 * avg + 11.8 * sylPerWord - 15.59));
  const score = clamp(s);
  return { score, note: `Grade ${grade} · ${avg.toFixed(0)} words/sentence` };
}

function scoreStructure(text: string, tips: string[], platform: "linkedin" | "x") {
  const paras = text.split(/\n\s*\n/).filter((p) => p.trim());
  const dense = paras.filter((p) => sentences(p).length > 3 || p.length > 320);
  let s = 75;
  if (platform === "linkedin") {
    if (paras.length < 3 && text.length > 400) {
      s -= 25;
      tips.push("Break the post into short paragraphs (1–3 lines). Walls of text get skipped on LinkedIn.");
    }
    if (/^\s*(→|•|-|\d+[.)])/m.test(text)) s += 10;
  }
  if (dense.length) {
    s -= Math.min(25, dense.length * 10);
    if (platform === "linkedin") tips.push("At least one paragraph is dense. Give each idea its own line.");
  }
  const score = clamp(s);
  return { score, note: score >= 75 ? "Easy to skim" : "Could breathe more" };
}

function scoreEngagement(text: string, tips: string[], ctaExpected: boolean) {
  let s = 60;
  const lastLines = text.trim().split("\n").slice(-2).join(" ");
  if (/\?\s*$/.test(text.trim()) || /\?/.test(lastLines)) s += 18;
  else if (ctaExpected) tips.push("End with a specific question to invite replies (e.g. “What’s one … you’d add?”).");
  const you = (text.match(/\byou(r)?\b/gi) ?? []).length;
  if (you >= 2) s += 8;
  if (/\d/.test(text)) s += 8;
  if (/(comment|dm me|link in (the )?comments)/i.test(text)) s += 4;
  const score = clamp(s);
  return { score, note: score >= 78 ? "Invites a response" : "Mostly broadcast" };
}

export function scoreLinkedIn(hook: string, body: string, hashtags: string[], ctaExpected = true): ScoreReport {
  const tips: string[] = [];
  const full = `${hook}\n\n${body}`;
  const hookR = scoreHook(hook, [], tips, 140);
  const read = scoreReadability(full, tips);
  const struct = scoreStructure(body, tips, "linkedin");
  const eng = scoreEngagement(full, tips, ctaExpected);

  let fit = 85;
  const len = full.length;
  if (len < 400) {
    fit -= 20;
    tips.push("This is short for LinkedIn. Add one concrete example or a lesson to give it substance.");
  } else if (len > 2200) {
    fit -= 20;
    tips.push(`At ${len} characters this is long. Cut the weakest paragraph — LinkedIn rewards posts people finish.`);
  }
  if (hashtags.length > 5) {
    fit -= 15;
    tips.push("Use 3 or fewer hashtags. More looks spammy and doesn’t increase reach.");
  }
  if (/https?:\/\//.test(body)) {
    fit -= 15;
    tips.push("Move links to the first comment — external links in the post body usually reduce distribution.");
  }

  const dimensions: ScoreDimension[] = [
    { key: "hook", label: "Hook strength", score: hookR.score, note: hookR.note },
    { key: "readability", label: "Readability", score: read.score, note: read.note },
    { key: "structure", label: "Clarity & structure", score: struct.score, note: struct.note },
    { key: "engagement", label: "Engagement potential", score: eng.score, note: eng.note },
    { key: "fit", label: "LinkedIn fit", score: clamp(fit), note: `${len.toLocaleString()} chars · ${hashtags.length} hashtag${hashtags.length === 1 ? "" : "s"}` },
  ];
  return finalize(dimensions, tips);
}

export function scoreX(posts: string[], ctaExpected = false): ScoreReport {
  const tips: string[] = [];
  const first = posts[0] ?? "";
  const full = posts.join("\n\n");
  const hookR = scoreHook(first.split("\n\n")[0] ?? first, [], tips, 120);
  const read = scoreReadability(full, tips);
  const struct = scoreStructure(full, tips, "x");
  const eng = scoreEngagement(full, tips, ctaExpected);

  let fit = 90;
  const over = posts.filter((p) => p.length > 280);
  if (over.length) {
    fit -= 40;
    tips.push(`${over.length} post${over.length > 1 ? "s exceed" : " exceeds"} X’s 280-character limit. Trim before publishing.`);
  }
  if (posts.length > 10) {
    fit -= 15;
    tips.push("Threads longer than ~8 posts lose most readers. Merge or cut.");
  }
  const tags = (full.match(/#\w+/g) ?? []).length;
  if (tags > 1) {
    fit -= 10;
    tips.push("Drop hashtags on X — one at most. They read as noise.");
  }

  const dimensions: ScoreDimension[] = [
    { key: "hook", label: "Hook strength", score: hookR.score, note: hookR.note },
    { key: "readability", label: "Readability", score: read.score, note: read.note },
    { key: "structure", label: "Information density", score: struct.score, note: posts.length > 1 ? `${posts.length}-post thread` : "Single post" },
    { key: "engagement", label: "Engagement potential", score: eng.score, note: eng.note },
    { key: "fit", label: "X fit", score: clamp(fit), note: over.length ? "Over character limit" : "Within limits" },
  ];
  return finalize(dimensions, tips);
}

function finalize(dimensions: ScoreDimension[], tips: string[]): ScoreReport {
  const weights = { hook: 0.3, readability: 0.2, structure: 0.15, engagement: 0.2, fit: 0.15 };
  const overall = clamp(dimensions.reduce((a, d) => a + d.score * weights[d.key], 0));
  return { overall, dimensions, suggestions: Array.from(new Set(tips)).slice(0, 5) };
}
