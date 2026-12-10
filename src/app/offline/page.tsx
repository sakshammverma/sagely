import Link from "next/link";
import { WifiOff } from "lucide-react";
import { SagelyMark } from "@/components/ui/platform-icons";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="paper grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <SagelyMark className="mx-auto mb-6 size-10" />
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl border border-line bg-surface text-sage">
          <WifiOff className="size-5" />
        </div>
        <h1 className="font-display text-[34px] leading-tight">You’re offline</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Your saved drafts live on this device, so the library still works. Generating new posts needs a connection.
        </p>
        <Link
          href="/app/library"
          className="mt-6 inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-medium text-[#fbfaf5]"
        >
          Open my library
        </Link>
      </div>
    </main>
  );
}
