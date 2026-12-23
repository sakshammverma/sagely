import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { BRAND } from "@/lib/brand";
import { ROOM_ENABLED } from "@/lib/flags";

export const metadata: Metadata = { title: "Privacy Policy", description: `What ${BRAND.name} stores, who it’s shared with, and how to delete it.` };

const Mail = () => <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="24 December 2026"
      intro={
        <p>
          This explains what {BRAND.name} stores, who receives it and how to delete it. We don’t sell your data, show ads or
          use third-party trackers. Questions: <Mail />.
        </p>
      }
      sections={[
        {
          title: "What we store",
          body: (
            <ul>
              <li>
                <strong>Without an account:</strong> your drafts, writing samples, post metrics and settings stay in your browser.
                Content you ask us to process still passes through our servers and AI providers.
              </li>
              <li>
                <strong>With an account:</strong> your name, email, password (stored only as a hash) and a copy of your studio, so
                it’s backed up and available on your other devices.
              </li>
              <li>
                <strong>Social features:</strong> links you save, notes, collections, profile details, photos, follows and weekly
                recaps. We strip location and camera data from photos. We save links to videos, not the videos.
              </li>
              {ROOM_ENABLED ? (
                <li>
                  <strong>The Room, if you join:</strong> your date of birth, whether your age was verified, your Room profile,
                  likes, matches and messages.
                </li>
              ) : null}
              <li>
                <strong>Security and limits:</strong> your sign-in sessions with IP address and browser type, and counters that
                prevent abuse. For signed-out visitors those counters use a scrambled form of the IP address.
              </li>
            </ul>
          ),
        },
        {
          title: "AI providers",
          body: (
            <>
              <p>
                To transcribe and write posts, we send providers the transcript, audio or video link you submit, plus your Brand
                DNA, writing samples or performance summary when a feature uses them. We don’t send your name, email or password
                as part of a request, but your content may contain personal details you put there.
              </p>
              <p>
                Our providers can include Google (Gemini), Groq and Anthropic. <strong>We don’t train AI models on your content.</strong>{" "}
                Some providers may: on Google’s free service, Google can use submitted content and the results to improve its
                products, and human reviewers may read them. Please don’t submit anything sensitive, confidential or personal.
              </p>
            </>
          ),
        },
        {
          title: "Other companies that receive data",
          body: (
            <ul>
              <li>Our hosting, database and email companies, which process data so the service can run.</li>
              <li>YouTube and Instagram, when we look up a link you paste or show a video’s thumbnail.</li>
              <li>LinkedIn, only if you choose to connect it. We receive your name, photo and email, not your posts.</li>
              <li>Authorities, if the law requires it.</li>
            </ul>
          ),
        },
        {
          title: "What other people can see",
          body: (
            <p>
              Collections are private until you make them public, and the studio is always private. Your profile, public
              collections and public recaps can be seen by anyone, unless you make your profile private in Profile &amp; privacy.
              Unlisted collections can be opened by anyone who has the link.
            </p>
          ),
        },
        {
          title: "Cookies and browser storage",
          body: (
            <p>
              We use cookies to keep you signed in and to connect LinkedIn securely, and browser storage for your workspace and offline
              access. We don’t use advertising or analytics cookies.
            </p>
          ),
        },
        {
          title: "Keeping and deleting data",
          body: (
            <>
              <p>
                We keep account data until you delete it. You can export your studio or delete it in Settings, and delete your whole
                account in Profile &amp; privacy. That removes your data from our live database right away. Copies in backups are
                overwritten as backups expire. Reports made for safety reasons are kept without your account details.
              </p>
              <p>
                You can also ask us for a copy of your data, or to correct or delete it, at <Mail />. Depending on where you live, you may
                have further rights, including complaining to your data protection authority.
              </p>
            </>
          ),
        },
        {
          title: "Age and changes",
          body: (
            <p>
              {BRAND.name} is for people aged 18 and over. If we change this policy in a way that matters, we’ll update the date above
              and tell account holders before it takes effect.
            </p>
          ),
        },
      ]}
    />
  );
}
