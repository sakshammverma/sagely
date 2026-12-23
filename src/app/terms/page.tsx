import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Terms of Service", description: `The rules for using ${BRAND.name}.` };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="24 December 2026"
      intro={
        <p>
          These terms apply when you use {BRAND.name}. If you don’t agree with them, please don’t use it. Our{" "}
          <Link href="/privacy">Privacy Policy</Link> explains how we handle data.
        </p>
      }
      sections={[
        {
          title: "Your account",
          body: <p>You must be 18 or older. Use accurate details, keep your password private and don’t share your account.</p>,
        },
        {
          title: "Your content",
          body: (
            <>
              <p>
                You keep all rights to what you add and to the drafts you create. You give us permission to store, process and display
                it only as needed to run the service, including sending it to AI providers.
              </p>
              <p>
                Only submit content you have the right to use. When you repurpose someone else’s video, you’re responsible for
                following copyright law and the platform’s rules, and for crediting the creator.
              </p>
            </>
          ),
        },
        {
          title: "AI-written drafts",
          body: (
            <p>
              Transcripts, drafts and suggestions are produced by AI. They can be wrong, and may resemble what other people receive.
              Check them before you publish. You’re responsible for what you post.
            </p>
          ),
        },
        {
          title: "What isn’t allowed",
          body: (
            <ul>
              <li>Breaking the law or infringing anyone’s rights.</li>
              <li>Harassment, hate, sexual content involving minors, impersonation or spam.</li>
              <li>Trying to get around usage limits, overload the service or access other people’s data.</li>
              <li>Reselling the service or using automated tools to scrape it.</li>
            </ul>
          ),
        },
        {
          title: "Early access and pricing",
          body: (
            <p>
              {BRAND.name} is in early access. All plans are currently free, features and limits may change, and we don’t take payments.
              We’ll never charge you without your agreement.
            </p>
          ),
        },
        {
          title: "Ending your use",
          body: (
            <p>
              You can delete your account at any time. We may suspend accounts that break these terms or put others at risk. If we close
              the service, we’ll give you reasonable notice to export your work.
            </p>
          ),
        },
        {
          title: "Our responsibility",
          body: (
            <p>
              The service is provided “as is”, without a promise that it will always be available or free of errors. To the extent the law
              allows, we aren’t liable for indirect losses or for lost profits, data or reputation. Nothing here limits rights you
              have that can’t be limited by law.
            </p>
          ),
        },
        {
          title: "Changes and contact",
          body: (
            <p>
              If we make important changes, we’ll update the date above and tell account holders before they take effect. Questions:{" "}
              <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>. {BRAND.name} isn’t affiliated with LinkedIn, X,
              YouTube or Instagram.
            </p>
          ),
        },
      ]}
    />
  );
}
