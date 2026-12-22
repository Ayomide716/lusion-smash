# Famoyegun Ayomide, portfolio

A walk through fourteen lamplit rooms in a row. Each project is an object in a room painted its own colour, and scrolling
walks you through the doorways from one to the next. The text is ordinary HTML and never waits for the 3D.

## Structure

| Path | What |
|---|---|
| `web/` | Next.js 16 site (TypeScript, Tailwind CSS 4) with its own small WebGL 2 engine and no 3D library |
| `web/src/world/` | The rooms: engine, shaders, colours and lights, and the walk |
| `web/public/world/` | The fourteen objects (9 to 85 KB each) and a still picture of every place |
| `tools/table/` | Blender (Python) scripts that model the objects, and the scripts that take the stills, share images and PDF |
| `engine/`, `services/` | From the earlier design (WebAssembly fluid, weather and visitor services). The site no longer uses them |

## The walk

- `walk.ts` holds the building (one box room every `DEEP` metres) and where you stand for each place. A place is an object's
  name with an optional mode: `stall`, `stall:close` (a project page), `stall:read` (the room slides up and text sits over its floor),
  `chair:file` (the résumé drawer).
- `World.tsx` sits in the layout, so changing page never rebuilds the scene. It reads the page's `data-beat="place"` elements
  and tells the engine how far along the walk the page is. Scrolling is the browser's own.
- `Beat.tsx` is one stop. Its words hold still on screen and hand over to the next stop's.
- `rooms.ts` holds the order of the rooms and every colour and light. `tell.ts` is how the page tells a room about something:
  the open service, the quote on show, what's typed in the form, the open résumé tab.
- Only the rooms you can see are drawn, each inside the doorway you see it through, and nothing is redrawn while nothing moves.
- **First paint**: a still of the first frame is in the HTML. The live picture is always a crop of the same frame
  (`FRAME` in `walk.ts`), so when it takes over nothing moves. After changing an object, a light or a camera, take the
  stills again with `tools/table/stills.mjs`.
- **Fallback**: reduced motion, data saver, 2G, no WebGL 2, no graphics chip, or a phone that can't keep up all show the
  stills, one behind each part of the page.
- Sideways drags turn an object, a tap opens its project, and a tap on the lamp switches it off and on. Up and down swipes
  always scroll the page.
- `?3d` forces the live scene on, for testing in software renderers.
- To change an object, edit `tools/table/models.py`, `models2.py` or `models3.py`, then run `mkdir -p out && python build.py &&
  python export.py` with Blender's Python (`bpy`), and copy `out/*.bin` to `web/public/world/`.
- The résumé on `/cv` and its print version come from `site.ts` and `app/cv/page.tsx`. After changing them, make the PDF again
  with `tools/table/pdf.mjs` (build with `NEXT_PUBLIC_SITE_URL` set first).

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
