// Site content. Projects and experience are real (projects written from each
// repository's code and README). Check: location, availability wording.

export const site = {
  name: "Famoyegun Ayomide",
  shortName: "Ayomide",
  initials: "FA",
  role: "Full-stack developer",
  pitch: "I design and build websites, online shops and apps that bring businesses customers, from the first sketch to launch day.",
  location: "Lagos, Nigeria · Remote",
  email: "ayomidefamoyegun1@gmail.com",
  whatsapp: {
    display: "+234 812 163 2484",
    href: `https://wa.me/2348121632484?text=${encodeURIComponent("Hi Ayomide, I found your portfolio and I'd like to talk about a project.")}`,
  },
  // Set NEXT_PUBLIC_SITE_URL for a custom domain; on Vercel the production URL is used automatically.
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000"),
  availability: "Available for freelance projects",
  socials: [
    { label: "GitHub", href: "https://github.com/Ayomide716" },
  ],
} as const;

export type Project = {
  slug: string;
  title: string;
  tagline: string;
  /** Plain words for the work table: what the client or their customers get. */
  gain: string;
  /** Shown as a small label: is it live, a sample, not out yet? */
  status: string;
  /** Which object on the 3D table stands for this project (see components/table/scene.ts). */
  object: "stall" | "ember" | "cake" | "journal" | "party" | "plant" | "books";
  year: string;
  role: string;
  stack: string[];
  hue: number;
  metrics: { value: string; label: string }[];
  problem: string;
  approach: string[];
  decisions: { title: string; body: string }[];
  outcome: string;
  links: { label: string; href: string }[];
  /** Phone screenshot shown on the card and case study. */
  image?: {
    src: string;
    alt: string;
    width: number;
    height: number;
    /** For screenshots that aren't phone-shaped: shown whole, centred on this colour. */
    backdrop?: string;
  };
  /** Public URL, shown as a browser frame when there's no screenshot. */
  live?: string;
};

export const projects: Project[] = [
  {
    slug: "naijahustle",
    title: "NaijaHustle",
    tagline: "A Fiverr-style freelance and jobs marketplace built for Nigerians.",
    gain: "Buyers pay in naira, the money is held safely, and sellers are paid once the work is done.",
    status: "Live",
    object: "stall",
    year: "2026",
    role: "Full-stack developer",
    stack: ["React", "TypeScript", "Supabase", "Flutterwave", "Deno Edge Functions", "TanStack Query", "Sentry"],
    hue: 150,
    metrics: [
      { value: "7 days", label: "a buyer's money is held safely before the seller is paid" },
      { value: "Naira", label: "card and bank payments, through Flutterwave" },
      { value: "26", label: "pages, from gigs and jobs to orders, messages and admin" },
    ],
    problem:
      "Nigerian freelancers and small businesses need somewhere local to buy and sell services, post jobs and get paid in naira. The hard part isn't the listings; it's trust: buyers need their money safe until work is delivered, and sellers need to know they'll actually be paid.",
    approach: [
      "Built both sides of the marketplace: gig listings and orders for buyers and sellers, plus a jobs board with applications for employers and talent.",
      "Integrated Flutterwave for card and bank payments, bank-account verification and subscriptions, all behind Supabase Edge Functions so no secret keys ever reach the browser.",
      "Added messaging, reviews, a blog and help centre, an admin dashboard, email notifications, and Sentry error monitoring.",
    ],
    decisions: [
      {
        title: "Escrow instead of instant payouts",
        body: "The full payment is held on the platform rather than split to the seller at checkout. A scheduled function settles completed orders only after a 7-day holding period, which leaves room for disputes and refunds.",
      },
      {
        title: "A webhook you can't fake or replay",
        body: "Every Flutterwave webhook must carry the secret hash, compared in constant time so it can't be guessed by timing. The transaction and amount are then re-verified with Flutterwave's API, and processing is idempotent, so duplicate deliveries are safe.",
      },
      {
        title: "Trust enforced in the database, not the UI",
        body: "A security pass removed the ability for users to update their own payment rows (which would have let someone mark an order paid without paying), and moved review eligibility into Postgres: you can only review someone you've actually completed an order or job with.",
      },
    ],
    outcome:
      "Live now: a two-sided marketplace with real payments, escrow and payouts, hardened so that the rules the UI shows are the rules the database enforces.",
    image: {
      src: "/work/naijahustle.jpg",
      alt: "NaijaHustle home screen on a phone: \"Turn Your Skills Into Wealth\" with Start Earning Today and Post a Job buttons",
      width: 1080,
      height: 1788,
    },
    live: "https://naija-skillshare.vercel.app",
    links: [
      { label: "Visit NaijaHustle", href: "https://naija-skillshare.vercel.app" },
    ],
  },
  {
    slug: "ember",
    title: "Ember",
    tagline: "A social app for friends, groups, chats and reels.",
    gain: "Built for Android, easy on data, and calm to use.",
    status: "Coming soon",
    object: "ember",
    year: "2026",
    role: "Founder, designer and developer",
    stack: ["React Native", "Expo", "TypeScript", "React", "Supabase", "Flutterwave"],
    hue: 18,
    metrics: [
      { value: "1 app", label: "for chats, calls, reels, stories and groups" },
      { value: "2 ways in", label: "an Android app and a version for the browser" },
      { value: "Offline", label: "videos can be saved and watched later" },
    ],
    problem:
      "Most social apps are heavy on data and loud to use. Ember is my own answer: one warm, simple place to keep up with the people you know, made for the phones and networks people here really have.",
    approach: [
      "Designed the look first: warm paper tones, one clay colour and quiet type, so people's posts are the loudest thing on the screen.",
      "Built the browser version first, then rebuilt it as a native Android app so scrolling, gestures and calls feel right on a phone.",
      "Added what people expect in one place: posts, stories, reels, chats with voice notes, voice and video calls, groups, events and a marketplace.",
    ],
    decisions: [
      {
        title: "Easy on data",
        body: "Videos are sized for phones, and people can save them to watch offline instead of loading them twice.",
      },
      {
        title: "Ads that go live when they're paid for",
        body: "Anyone can promote a post and pay in naira through Flutterwave. The ad starts by itself once the payment is confirmed.",
      },
    ],
    outcome: "The Android app is built and being tested. A link will appear here when it launches.",
    image: {
      src: "/work/ember.jpg",
      alt: "Ember's home screen: stories along the top, then a post from Tarkwa Bay with a photo of water",
      width: 350,
      height: 790,
    },
    links: [],
  },
  {
    slug: "oven-and-ivory",
    title: "Oven & Ivory",
    tagline: "An order page that turns a cake shop's visitors into WhatsApp orders.",
    gain: "Customers pick a cake, see the delivery fee and total, then send the whole order in one tap.",
    status: "Sample",
    object: "cake",
    year: "2026",
    role: "Designer and developer",
    stack: ["HTML", "CSS", "JavaScript", "WhatsApp"],
    hue: 340,
    metrics: [
      { value: "1 tap", label: "sends the finished order to WhatsApp" },
      { value: "12", label: "Lagos delivery areas, each with its own fee" },
      { value: "Live total", label: "that updates with every size and quantity" },
    ],
    problem:
      "Many cake shops take orders in chat, one question at a time: which size, which flavour, how much to Yaba? This is a sample I made to show a better way. Oven & Ivory is a made-up shop, so its prices and reviews are made up too.",
    approach: [
      "Put the whole menu on one page, with sizes, flavours and prices that update as you choose.",
      "Added the delivery area and date before the order is sent, so the customer already knows the full cost.",
      "Wrote the order out as a ready WhatsApp message, because that is where shops already talk to customers.",
    ],
    decisions: [
      {
        title: "No app and no account",
        body: "Customers go from the menu to a finished order without signing up for anything.",
      },
      {
        title: "The shop keeps its WhatsApp",
        body: "Orders arrive as normal messages, so nobody has to learn a new tool.",
      },
    ],
    outcome: "A working sample any bakery can try. A real one would carry the shop's own cakes, prices and delivery areas.",
    image: {
      src: "/work/oven-ivory.jpg",
      alt: "Oven & Ivory sample site on a phone: \"Cakes worth gathering for.\" with a Choose your cake button",
      width: 485,
      height: 900,
    },
    live: "https://oven-ivory-cakes-demo.vercel.app",
    links: [{ label: "Try the sample shop", href: "https://oven-ivory-cakes-demo.vercel.app" }],
  },
  {
    slug: "jaesir",
    title: "JAESIR Journal",
    tagline: "The website of an engineering research journal at Ambrose Alli University, Ekpoma.",
    gain: "Authors read the guidelines, download the templates and submit their papers online.",
    status: "Live",
    object: "journal",
    year: "2026",
    role: "Designer and developer",
    stack: ["HTML", "CSS", "JavaScript", "Vercel Functions", "Brevo"],
    hue: 220,
    metrics: [
      { value: "Online", label: "paper submission, sent straight to the editors" },
      { value: "4", label: "ready documents for authors to download" },
      { value: "Open", label: "access, so every accepted paper is free to read" },
    ],
    problem:
      "A new journal has to look trustworthy before anyone sends it their research. JAESIR needed a site that explains what it publishes, what it costs and how to submit, without a long back and forth by email.",
    approach: [
      "Set out the aims, editorial board, author guidelines, ethics policy and fees as short, clear pages.",
      "Drew the opening picture in code: a gear, a bridge, a circuit and a molecule that sketch themselves like an engineer's drawing.",
      "Added a submission form that takes the paper, title page and declaration and emails them to the editors.",
    ],
    decisions: [
      {
        title: "Fees up front",
        body: "Both fees are shown beside the step they belong to, so authors know the cost before they write a word.",
      },
      {
        title: "Quick on any connection",
        body: "The drawing is code rather than a photo, so the page stays light for readers on campus networks.",
      },
    ],
    outcome: "Live and open for papers for its first issue, with its own form for sending them in.",
    image: {
      src: "/work/jaesir.jpg",
      alt: "JAESIR journal website on a phone, with a technical drawing of a gear, a bridge and a circuit above the journal's name",
      width: 485,
      height: 900,
    },
    live: "https://jaesir-journal.vercel.app",
    links: [{ label: "Visit JAESIR", href: "https://jaesir-journal.vercel.app" }],
  },
  {
    slug: "larshaun-party-packs",
    title: "Larshaun Party Packs",
    tagline: "A sales, inventory and reporting dashboard for a party supplies business.",
    gain: "The owner records a sale, sees profit and stock update, and hands over a proper invoice.",
    status: "Live",
    object: "party",
    year: "2026",
    role: "Full-stack developer",
    stack: ["React", "TypeScript", "Supabase", "Recharts", "jsPDF", "PapaParse"],
    hue: 30,
    metrics: [
      { value: "1 click", label: "makes a branded invoice or voucher" },
      { value: "6", label: "areas: sales, stock, customers, reports and more" },
      { value: "Any list", label: "exports to a spreadsheet for the accountant" },
    ],
    problem:
      "The business was tracking sales, expenses and stock by hand, which made it hard to know what was actually profitable, when to reorder, and to send customers a proper invoice.",
    approach: [
      "Built a single dashboard for recording sales and expenses, with profit worked out automatically.",
      "Added inventory with low-stock reorder alerts, a simple customer list (CRM), and a reports view with charts.",
      "Made paperwork one click: branded PDF invoices and vouchers, plus CSV exports for the accountant.",
    ],
    decisions: [
      {
        title: "Documents generated in the browser",
        body: "Invoices and vouchers are rendered client-side with jsPDF and autoTable, each carrying its own reference number stored against the sale, so there's no document server to run or pay for.",
      },
      {
        title: "Numbers the owner can act on",
        body: "The dashboard leads with the financial summary and profit, and stock levels flag items to reorder, rather than burying the useful figures in tables.",
      },
    ],
    outcome:
      "The owner records a sale, sees profit and stock update straight away, and hands the customer a professional invoice on the spot.",
    image: {
      src: "/work/larshaun.jpg",
      alt: "Larshaun Party Packs sign-in screen, where the owner opens the dashboard",
      width: 500,
      height: 860,
    },
    live: "https://larshaun-party-packs.vercel.app",
    links: [
      { label: "Visit live site", href: "https://larshaun-party-packs.vercel.app" },
      { label: "View code on GitHub", href: "https://github.com/Ayomide716/larshaun-party-packs" },
    ],
  },
  {
    slug: "zwcc-business-grant",
    title: "ZWCC Business Grant",
    tagline: "A mobile app that runs a church's business grant programme, from application to a year of monitoring.",
    gain: "Applications, documents, reviews and a year of reports in one place, even on a weak network.",
    status: "Mobile app",
    object: "plant",
    year: "2026",
    role: "Mobile & backend developer",
    stack: ["React Native", "Expo", "TypeScript", "Supabase", "React Query", "Zod"],
    hue: 215,
    metrics: [
      { value: "1 year", label: "of reports followed up after each grant" },
      { value: "47", label: "screens for applicants, the committee and admins" },
      { value: "~200 KB", label: "per photo instead of about 4 MB, so uploads work on slow networks" },
    ],
    problem:
      "Zion World Christian Center in Lagos needed to run its 2026 business grant end to end: applications, document verification, committee review, signed agreements and a year of beneficiary reports. The catch: the client's exact process wasn't final while the app was being built.",
    approach: [
      "Built a native Android and iOS app with separate experiences for applicants, the grant committee and administrators.",
      "Made the workflow data, not code: statuses, transitions, approval stages, required documents, form questions and notification copy all live in configuration that the screens read.",
      "Designed for Nigerian mobile networks from the start: slow, metered and often dropping out.",
    ],
    decisions: [
      {
        title: "The workflow is configuration",
        body: "A small engine evaluates the workflow config, and one screen renders every form step from it. When the client changes the process, it's an edit to one file, not a rewrite. Even the database's access rules read the same status flags.",
      },
      {
        title: "Security lives in Postgres",
        body: "Row Level Security on every table, private storage with short-lived signed URLs, and triggers that stop applicants verifying their own documents, editing signed agreement terms or promoting themselves. The audit log is append-only, even for admins.",
      },
      {
        title: "Built for bad connections",
        body: "Form drafts save to the device on every keystroke and sync in the background, so a dropped connection never loses a half-written proposal. Photos are compressed from about 4 MB to about 200 KB before upload, and nothing is downloaded until it's needed.",
      },
    ],
    outcome:
      "A complete grant-management app that ships as an Android APK and iOS build, and adapts to the client's process as it firms up without touching the screens.",
    image: {
      src: "/work/zwcc-business-grant.jpg",
      alt: "ZWCC Business Grant splash screen: the ZWCC flame logo on navy, with the app name and Lagos, Nigeria",
      width: 1077,
      height: 1077,
      backdrop: "#0b2545",
    },
    links: [{ label: "View code on GitHub", href: "https://github.com/Ayomide716/zwcc-business" }],
  },
  {
    slug: "amelia-hart",
    title: "Amelia Hart Story Studio",
    tagline: "A marketing site for a book marketing expert, built to turn authors into clients.",
    gain: "Authors see the work, read the reviews and start a chat in one tap.",
    status: "Live",
    object: "books",
    year: "2026",
    role: "Frontend developer",
    stack: ["React", "TypeScript", "Vite", "Tailwind CSS", "shadcn/ui", "Framer Motion"],
    hue: 330,
    metrics: [
      { value: "1 tap", label: "opens a WhatsApp chat with Amelia" },
      { value: "Free audit", label: "as the first step, instead of a price list" },
      { value: "Blog", label: "with guides for authors who are searching for help" },
    ],
    problem:
      "Amelia helps authors market their books (campaigns, Amazon optimisation, cinematic trailers, covers and ghostwriting) and needed a site that shows the work and makes it easy for an author to get in touch.",
    approach: [
      "Structured the page as a sales journey: what she offers, how it works, pricing, testimonials, samples, questions and contact.",
      "Showcased the work directly: book trailers and campaign visuals she has made.",
      "Added scroll-triggered animation throughout with Framer Motion, plus full SEO metadata.",
    ],
    decisions: [
      {
        title: "Contact where the client already works",
        body: "The contact form opens a ready-written WhatsApp message, because that's where Amelia replies to authors. Fewer steps for them, faster replies from her.",
      },
      {
        title: "A free first step, not a price list",
        body: "Every book is different, so the pricing section starts with a free audit. Authors can say yes to something small before they talk about money.",
      },
    ],
    outcome:
      "A polished, fast site that presents Amelia's services clearly and gives authors a one-tap way to start a conversation.",
    image: {
      src: "/work/amelia-hart.jpg",
      alt: "Amelia Hart site on a phone: \"Your book deserves more readers.\" with a Get your free audit button",
      width: 1080,
      height: 1598,
    },
    live: "https://www.ameliahartbook.com",
    links: [{ label: "Visit ameliahartbook.com", href: "https://www.ameliahartbook.com" }],
  },
];

export type Testimonial = {
  quote: string;
  name: string;
  /** What the work was, shown under the name. */
  context: string;
  /** Case study it's about, if there is one on the site. */
  project?: string;
  /** Otherwise, the live site it's about. */
  url?: string;
};

/**
 * Client words. Mr Fred's is verbatim; the others are lightly edited for length
 * from what the clients sent, without adding anything they didn't say.
 */
export const testimonials: Testimonial[] = [
  {
    quote:
      "Working with Ayomide was a seamless experience. He delivered a fast, reliable, and user-friendly web app tailored to our exact needs. Everything works as expected, and the platform has made managing our operations much easier.",
    name: "Mr Fred",
    context: "ZWCC Business Grant",
    project: "zwcc-business-grant",
  },
  {
    quote:
      "Ayomide understood exactly what I wanted for my book marketing website and brought it to life better than I imagined. It's clean, professional and easy to navigate, and he was quick to respond whenever I had feedback. I'm really happy with the result.",
    name: "Amelia Hart",
    context: "Book marketing website",
    project: "amelia-hart",
  },
  {
    quote:
      "Ayomide was easy to talk to from day one and took the time to understand what I needed. He cared about the small details, so everything looked polished, and the whole process was smooth. I'd recommend him to anyone who needs a reliable website designer.",
    name: "Raphael",
    context: "Author Lab",
    url: "https://ralphweb.vercel.app",
  },
  {
    quote:
      "I had a clear picture of how my author website should look, and Ayomide followed it to the letter. My books, my author story and every key section are presented exactly the way I asked, and it still feels polished and professional.",
    name: "John Stewart",
    context: "Book marketing website",
    url: "https://johnstewart.org",
  },
];

/**
 * Live client sites without a full case study. Descriptions come from what
 * each client said about the work (see `testimonials`), nothing more.
 */
export const moreWork = [
  {
    title: "Author Lab",
    client: "Raphael",
    kind: "Book marketing website",
    note: "Built with close attention to the small details, so every page feels polished.",
    url: "https://ralphweb.vercel.app",
  },
  {
    title: "John Stewart",
    client: "John Stewart",
    kind: "Book marketing website",
    note: "His books, author story and key sections, presented exactly to his brief.",
    url: "https://johnstewart.org",
  },
];

/** What clients can hire me for; each points at the project that proves it. */
export const services = [
  {
    title: "Business websites",
    body: "Fast sites that explain what you do and turn visitors into messages, calls and orders.",
    includes: ["Designed around your business", "Looks right on Google and in WhatsApp links", "Enquiries that reach your phone"],
    proof: "amelia-hart",
  },
  {
    title: "Online shops & marketplaces",
    body: "Places where people buy and sell, with accounts, naira payments, messages and an admin side to run it all.",
    includes: ["Customer accounts", "Card and bank payments through Flutterwave", "A dashboard to manage orders"],
    proof: "naijahustle",
  },
  {
    title: "Business dashboards",
    body: "Sales, stock and reporting tools that replace spreadsheets and show owners the numbers that matter.",
    includes: ["Reports and charts", "Invoices as PDF files", "Lists you can open in Excel"],
    proof: "larshaun-party-packs",
  },
  {
    title: "Mobile apps",
    body: "Android and iPhone apps, built to keep working on slow and patchy networks.",
    includes: ["One app for Android and iPhone", "Forms that survive a lost connection", "Ready for the app stores"],
    proof: "zwcc-business-grant",
  },
] as const;

export const workflow = [
  { title: "Talk", body: "We go through the problem, who it's for and what a good result looks like." },
  { title: "Plan", body: "I send a written scope, a timeline and a fixed quote before any code is written." },
  { title: "Build", body: "I build in small slices and share a live preview link, so you see progress as it happens." },
  { title: "Launch", body: "I handle deployment, monitoring and the handover, so you're never left guessing." },
] as const;

export const experience = [
  {
    company: "Independent",
    role: "Freelance Full-stack Developer",
    period: "2026 to present",
    summary:
      "Designing and shipping web and mobile products end to end, from the database and payments to the interface: a freelance marketplace with escrow payments (NaijaHustle), a social app for Android (Ember), a research journal's website (JAESIR), a grant-management app for Zion World Christian Center, a sales and inventory dashboard for Larshaun Party Packs, and book marketing websites for Amelia Hart, Raphael (Author Lab) and author John Stewart.",
  },
];

export const skills = [
  {
    group: "Product",
    items: ["User research", "Planning in small steps", "Testing ideas", "Analytics"],
  },
  {
    group: "Frontend",
    items: ["TypeScript", "React / Next.js", "React Native / Expo", "Tailwind CSS", "Three.js / WebGPU"],
  },
  {
    group: "Backend",
    items: ["Supabase / PostgreSQL", "Row Level Security", "Edge Functions (Deno)", "Payments (Flutterwave)", "Node.js"],
  },
  {
    group: "Platform",
    items: ["Vercel", "Expo EAS builds", "Sentry monitoring", "Vitest", "Rust → WebAssembly"],
  },
];

export const principles = [
  {
    title: "Start small, start soon",
    body: "Get something real in front of customers early, then let what they do steer the rest.",
  },
  {
    title: "Clear prices, in writing",
    body: "You see the plan and a fixed quote before I write any code, so nothing surprises you later.",
  },
  {
    title: "Fast on every phone",
    body: "People leave slow sites. I measure speed on phones and treat a slow page as a bug.",
  },
];
