import type { Metadata } from "next";
import type { ReactNode } from "react";

import Navbar from "@/components/Navbar";
import NewsHubButton from "@/components/NewsHubButton";
import Footer from "@/components/Footer";
import WineCheckBottleCard from "@/components/WineCheckBottleCard";
import { fetchWineCheckSession } from "@/lib/fetchWineCheckSession";
import { appStoreLinkProps } from "@/lib/appStore";

type PageProps = { params: { id: string } };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const session = await fetchWineCheckSession(params.id);
  if (!session) {
    return {
      title: "Wine Check expired · CleverCollector",
      description: "This Wine Check link is no longer active.",
    };
  }

  const title = session.title?.trim() || "Wine Check";
  const bottleCount = session.bottles.length;
  const description = `${session.ownerFirstName} wants your take on ${bottleCount} wine${
    bottleCount === 1 ? "" : "s"
  }. Tap to view and leave your verdict.`;

  const firstLabel = session.bottles[0]?.labelImageUrl;
  const images = firstLabel?.startsWith("http")
    ? [{ url: firstLabel, width: 400, height: 600, alt: title }]
    : [{ url: "/opengraph-image", width: 1200, height: 630, alt: "CleverCollector Wine Check" }];

  return {
    title: `${title} · CleverCollector Wine Check`,
    description,
    openGraph: {
      title: `${title} · CleverCollector Wine Check`,
      description,
      type: "website",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · CleverCollector Wine Check`,
      description,
      images: images.map((i) => i.url),
    },
  };
}

function MainShell({ children }: { children: ReactNode }) {
  return (
    <div className="cc-watches-bg min-h-screen text-white">
      <Navbar />
      <main className="mx-auto max-w-lg px-6 py-10 md:max-w-xl md:py-14">{children}</main>
      <Footer />
    </div>
  );
}

function WineCheckExpired() {
  return (
    <MainShell>
      <div className="mx-auto max-w-xl text-center">
        <h1 className="font-heading text-2xl font-bold tracking-wide text-[#f2ead0] md:text-3xl">
          This Wine Check has expired
        </h1>
        <p className="mt-4 text-base leading-relaxed text-white/85">
          The link you followed is no longer active. Wine Checks expire after 7 days.
        </p>
        <NewsHubButton
          {...appStoreLinkProps}
          label="Download CleverCollector"
          className="mt-8"
          aria-label="Download CleverCollector on the App Store"
        />
      </div>
    </MainShell>
  );
}

export default async function WineCheckPage({ params }: PageProps) {
  const session = await fetchWineCheckSession(params.id);

  if (!session) {
    return <WineCheckExpired />;
  }

  const heading = session.title?.trim() || "Wine Check";

  return (
    <MainShell>
      <div className="mb-8 text-center">
        <h1 className="font-heading text-2xl font-bold tracking-wide text-[#f2ead0] md:text-3xl">
          {heading}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/85 md:text-base">
          <span className="text-[#d4b04a]">{session.ownerFirstName}</span> wants your take on these
          wines
        </p>
      </div>

      <div className="space-y-5">
        {session.bottles.map((bottle) => (
          <WineCheckBottleCard key={bottle.id} sessionId={session.id} bottle={bottle} />
        ))}
      </div>

      <div className="mt-10 text-center">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#d4b04a]">
          Get CleverCollector
        </p>
        <NewsHubButton
          {...appStoreLinkProps}
          label="Download on the App Store"
          aria-label="Download CleverCollector on the App Store"
        />
      </div>
    </MainShell>
  );
}