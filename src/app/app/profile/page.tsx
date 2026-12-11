import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { ProfileEditor } from "@/components/profile/profile-editor";

export const metadata: Metadata = { title: "Profile & privacy" };

export default function ProfilePage() {
  return (
    <>
      <PageHeader
        title="Profile & privacy"
        description="How you appear on your public page, who can find you, and who you’ve blocked."
      />
      <ProfileEditor />
    </>
  );
}
