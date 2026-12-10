import type { Metadata } from "next";
import { BrandDnaWorkspace } from "@/components/brand-dna/brand-dna-workspace";

export const metadata: Metadata = { title: "Brand DNA" };

export default function BrandDnaPage() {
  return <BrandDnaWorkspace />;
}
