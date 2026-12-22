import Image from "next/image";
import type { Project } from "@/content/site";

/** The project's own screen, in a plain phone. */
export function ProjectVisual({ project }: { project: Project }) {
  if (!project.image) return null;
  const { src, alt, width, height, backdrop } = project.image;
  return (
    <div className="handset">
      <div style={{ aspectRatio: backdrop ? 9 / 17 : width / height, background: backdrop }}>
        <Image src={src} alt={alt} fill sizes="(min-width: 768px) 340px, 74vw" style={{ objectFit: backdrop ? "contain" : "cover", objectPosition: "top" }} />
      </div>
    </div>
  );
}
