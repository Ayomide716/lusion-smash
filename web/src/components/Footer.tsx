import Link from "next/link";
import { site } from "@/content/site";
import { LastUpdated } from "@/components/LastUpdated";
import { Wordmark } from "@/components/motion/Wordmark";

export function Footer() {
  return (
    <footer className="foot">
      <Wordmark text={site.name} />
      <div className="foot-row">
        <p>
          © {new Date().getFullYear()} {site.name}. <LastUpdated />
        </p>
        <p>
          <a href={site.socials[0].href} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <Link href="/cv">Résumé</Link>
          <Link href="/how-it-works">How this site was made</Link>
        </p>
      </div>
    </footer>
  );
}
