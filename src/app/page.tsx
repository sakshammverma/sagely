import { SiteHeader } from "@/components/marketing/site-header";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { Demo } from "@/components/marketing/demo";
import { BrandDnaShowcase } from "@/components/marketing/brand-dna-showcase";
import { PerformanceShowcase } from "@/components/marketing/performance-showcase";
import { Features } from "@/components/marketing/features";
import { Audience } from "@/components/marketing/audience";
import { Pricing } from "@/components/marketing/pricing";
import { Faq } from "@/components/marketing/faq";
import { FinalCta, SiteFooter } from "@/components/marketing/final-cta";

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <HowItWorks />
        <Demo />
        <BrandDnaShowcase />
        <PerformanceShowcase />
        <Features />
        <Audience />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
