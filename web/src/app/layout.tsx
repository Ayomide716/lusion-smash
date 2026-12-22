import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { EARLY } from "@/world/early";
import { World } from "@/world/World";
import { services, site } from "@/content/site";
import "./globals.css";

const sans = localFont({
  src: "../fonts/mona-sans.woff2",
  variable: "--font-sans-face",
  weight: "400 600",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "100% 108%" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}, ${site.role}`, template: `%s, ${site.name}` },
  description: site.pitch,
  authors: [{ name: site.name }],
  openGraph: {
    type: "website",
    siteName: site.name,
    title: `${site.name}, ${site.role}`,
    description: site.pitch,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#2b0906", colorScheme: "dark", viewportFit: "cover" };

// Structured data so search engines can show the name, role and services properly.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${site.url}/#person`,
      name: site.name,
      jobTitle: "Freelance Full-stack Developer",
      description: site.pitch,
      url: site.url,
      email: `mailto:${site.email}`,
      address: { "@type": "PostalAddress", addressLocality: "Lagos", addressCountry: "NG" },
      knowsAbout: ["React", "Next.js", "TypeScript", "React Native", "Supabase", "PostgreSQL", "Payments integration"],
      sameAs: site.socials.map((s) => s.href),
    },
    {
      "@type": "ProfessionalService",
      "@id": `${site.url}/#service`,
      name: `${site.name}, freelance web and app development`,
      url: site.url,
      founder: { "@id": `${site.url}/#person` },
      areaServed: "Worldwide",
      address: { "@type": "PostalAddress", addressLocality: "Lagos", addressCountry: "NG" },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Services",
        itemListElement: services.map((s) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: s.title, description: s.body },
        })),
      },
    },
    { "@type": "WebSite", "@id": `${site.url}/#website`, url: site.url, name: site.name, publisher: { "@id": `${site.url}/#person` } },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-world="wait" suppressHydrationWarning className={sans.variable}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: EARLY }} />
        <a href="#main" className="skip">
          Skip to content
        </a>
        <noscript>
          <style>{`.world{position:absolute}.beat-still{display:block!important;position:absolute;inset:0 0 auto;height:100svh}.beat-still img{width:100%;height:100%;object-fit:cover}.beat[data-pin]{height:auto;min-height:100svh}.beat[data-pin]>.words{position:relative;height:auto;min-height:100svh;opacity:1;visibility:visible!important}`}</style>
        </noscript>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <World />
        <Header />
        <main id="main">{children}</main>
        <Footer />
        {/* Vercel serves the analytics script; elsewhere it would 404. */}
        {process.env.NEXT_PUBLIC_VERCEL_ENV && <Analytics />}
      </body>
    </html>
  );
}
