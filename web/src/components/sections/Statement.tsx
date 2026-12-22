import { ScrollHighlight } from "@/components/motion/ScrollHighlight";

/** One sentence that lights up word by word as it is read. */
export function Statement() {
  return (
    <section aria-label="What I do" className="container-page py-24 md:py-40">
      <ScrollHighlight
        className="max-w-5xl font-display text-3xl leading-[1.15] font-semibold tracking-[-0.03em] text-balance md:text-6xl"
        text="I make sites and apps that *load* *fast,* look right on every phone and make it *easy* *to* *buy* from you."
      />
    </section>
  );
}
