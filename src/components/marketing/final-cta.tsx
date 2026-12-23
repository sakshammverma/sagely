import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/ui/interactive";
import { SagelyMark } from "@/components/ui/platform-icons";
import { BRAND } from "@/lib/brand";
import { Container } from "./section";
import { SectionLink } from "./section-link";

export function FinalCta() {
  return (
    <section className="py-16 sm:py-24">
      <Container>
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] bg-primary-deep px-7 py-16 text-center text-[#efe9dc] sm:px-14 sm:py-24">
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage: "radial-gradient(circle at 1px 1px, #efe9dc 1px, transparent 0)",
                backgroundSize: "22px 22px",
              }}
              aria-hidden
            />
            <div className="pointer-events-none absolute -bottom-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-sage/25 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -right-32 -top-40 size-[420px] rounded-full bg-wine/45 blur-3xl" aria-hidden />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="font-display text-[44px] leading-[1.02] tracking-[-0.02em] text-[#fbfaf5] sm:text-[64px]">
                Your next video is <span className="italic text-wine-rose">already</span> a week of posts.
              </h2>
              <p className="mx-auto mt-5 max-w-lg text-[16px] leading-relaxed text-sage-soft">
                Paste a link and get your first draft in under a minute. Free, no credit card.
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  href="/app/create"
                  className="group inline-flex h-12 items-center gap-2 rounded-2xl bg-[#fbfaf5] px-6 text-[15px] font-medium text-primary-deep shadow-lift transition hover:bg-white active:scale-[0.98]"
                >
                  Repurpose my content
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <SectionLink
                  section="demo"
                  className="inline-flex h-12 items-center rounded-2xl px-5 text-[15px] font-medium text-[#efe9dc] transition hover:bg-white/10"
                >
                  Try the demo
                </SectionLink>
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

function FooterLink({ href, label }: { href: string; label: string }) {
  const className = "inline-block py-1 text-[13.5px] text-ink-soft transition hover:text-primary";
  if (href.startsWith("#"))
    return (
      <SectionLink section={href.slice(1)} className={className}>
        {label}
      </SectionLink>
    );
  return href.startsWith("/") ? (
    <Link href={href} className={className}>
      {label}
    </Link>
  ) : (
    <a href={href} className={className}>
      {label}
    </a>
  );
}

export function SiteFooter() {
  const cols: { title: string; links: { label: string; href: string }[] }[] = [
    {
      title: "Product",
      links: [
        { label: "How it works", href: "#how" },
        { label: "Demo", href: "#demo" },
        { label: "Brand DNA", href: "#brand-dna" },
        { label: "Pricing", href: "#pricing" },
      ],
    },
    {
      title: "App",
      links: [
        { label: "Create a post", href: "/app/create" },
        { label: "Dashboard", href: "/app" },
        { label: "Post library", href: "/app/library" },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "FAQ", href: "#faq" },
        { label: "Contact", href: `mailto:${BRAND.supportEmail}` },
        { label: "Privacy", href: "/privacy" },
        { label: "Terms", href: "/terms" },
      ],
    },
  ];
  return (
    <footer className="border-t border-line pb-12 pt-14">
      <Container>
        <div className="flex flex-col justify-between gap-10 md:flex-row">
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2.5">
              <SagelyMark className="size-8" />
              <span className="font-display text-[26px] leading-none">{BRAND.name}</span>
            </Link>
            <p className="mt-4 text-[13.5px] leading-relaxed text-muted">{BRAND.description}</p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {cols.map((c) => (
              <div key={c.title}>
                <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-faint">{c.title}</p>
                <ul className="mt-2">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      <FooterLink {...l} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-line pt-6 text-[12px] text-muted sm:flex-row">
          <p>© {BRAND.name}. All rights reserved.</p>
          <p>Not affiliated with LinkedIn, X, YouTube or Instagram.</p>
        </div>
      </Container>
    </footer>
  );
}
