import { projects } from "@/content/site";
import { WorkTable } from "@/components/table/WorkTable";
import { Hero } from "@/components/sections/Hero";
import { MoreWork } from "@/components/sections/MoreWork";
import { Statement } from "@/components/sections/Statement";
import { Services } from "@/components/sections/Services";
import { Testimonials } from "@/components/sections/Testimonials";
import { About } from "@/components/sections/About";
import { Contact } from "@/components/sections/Contact";

export default function Home() {
  return (
    <>
      <WorkTable projects={projects}>
        <Hero />
      </WorkTable>
      <MoreWork />
      <Statement />
      <Testimonials />
      <Services />
      <About />
      <Contact />
    </>
  );
}
