# Famoyegun Ayomide, portfolio

One dark room and one lamp. Each project is an object on the same table, in a room painted its own colour, and the camera
walks from one to the next as you scroll. The text is ordinary HTML and never waits for the 3D.

## Structure

| Path | What |
|---|---|
| `web/` | Next.js 16 site (TypeScript, Tailwind CSS 4) with its own small WebGL 2 engine and no 3D library |
| `web/src/world/` | The room: engine, shaders, colours and lights, and where the camera stands |
| `web/public/world/` | The nine objects (20 to 85 KB each) and a still picture of every place |
| `tools/table/` | Blender (Python) scripts that model the objects, and the script that takes the stills |
| `engine/`, `services/` | From the earlier design (WebAssembly fluid, weather and visitor services). The site no longer uses them |

## The room

- `World.tsx` sits in the layout, so changing page never rebuilds the scene. Any element with `data-beat="place"` tells the
  camera where to be: `stall`, `stall:close` (a project page), `stall:read` (a quiet wall behind text), `lamp:desk`.
- **First paint**: a still of the first frame is in the HTML. The live picture is always a crop of the same frame
  (`FRAME` in `engine.ts`), so when it takes over nothing moves. After changing an object, a light or a camera, take the
  stills again with `tools/table/stills.mjs`.
- **Moving between pages**: the camera travels from wherever it is. Going into a project turns its object once.
- **Fallback**: reduced motion, data saver, 2G, no WebGL 2, no graphics chip, or a phone that can't keep up all show the
  stills, one behind each part of the page.
- `rooms.ts` holds every colour, light and camera position.
- Sideways drags turn an object, a tap opens its project, and a tap on the lamp switches it off and on. Up and down swipes
  always scroll the page.
- `?3d` forces the live scene on, for testing in software renderers.
- To change an object, edit `tools/table/models.py` or `models2.py`, then run `mkdir -p out && python build.py && python
  export.py` with Blender's Python (`bpy`), and copy `out/*.bin` to `web/public/world/`.

## Develop

```bash
cd web
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
```

## Environment variables (all optional)

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Canonical URL for metadata, sitemap and share images (on Vercel it defaults to the project's production URL; set it for a custom domain) |
| `RESEND_API_KEY` | Enables contact-form email via [Resend](https://resend.com); without it messages are logged |
| `CONTACT_TO_EMAIL` | Where contact messages go (defaults to the email in `site.ts`) |
| `CONTACT_FROM_EMAIL` | Verified sender address in Resend |

## Deploy (Vercel, free Hobby plan)

Import the repo on Vercel, set **Root Directory** to `web`, add the environment variables above and deploy.
To see visitor numbers, open the project's **Analytics** tab on Vercel and enable Web Analytics (the `<Analytics />`
component is already in the layout).

SEO: the layout carries Person / ProfessionalService / WebSite structured data, each case study has CreativeWork
data, and each has its own share image in `web/public/og/`.

## Content

Everything lives in `web/src/content/site.ts`: projects, services, the working process, experience and links.
