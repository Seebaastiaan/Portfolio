export const personalInfo = {
  name: "Sebastian Jara",
  role: "Frontend Engineer",
  location: "Mexico City, Mexico",
  availability: "Remote · Available worldwide",
  status: "Open to frontend internships and junior roles",
  headline: "Engineering. Designed.",
  subheadline:
    "I design and build product interfaces: a pitch-analytics lab, a learning platform, a native Mac app.",
  email: "sebasjara1503@gmail.com",
};

/** Prizes named on the cover. */
export const awards = [
  "1st place, ISAC Sports Analytics Hackathon 2026",
  "Open Source Winner, Mobility & AI Hackathon 2025",
];

/** Drawing metadata — the portfolio is laid out as a single engineering sheet. */
export const sheet = {
  number: "SJ—001",
  coordinates: "19.4326° N  99.1332° W",
  scale: "1:1",
};

export const socialLinks = {
  linkedin: "https://linkedin.com/in/sebastianjara24/",
  github: "https://github.com/Seebaastiaan",
  resume: "/Resume.pdf",
  email: "mailto:sebasjara1503@gmail.com",
};

/** Procedural 3D models, one per figure. */
export type ModelId =
  | "pitch"
  | "rail"
  | "crate"
  | "steps";

export interface ImageMedia {
  type: "image";
  src: string;
  alt: string;
  width: number;
  height: number;
  /** A capture taken on a phone, shown on narrow screens. */
  mobile?: { src: string; width: number; height: number };
}

/** A short clip. Always shown muted, looping and with its poster. */
export interface VideoMedia {
  type: "video";
  src: string;
  poster: string;
  alt: string;
  width: number;
  height: number;
}

/**
 * What the project's own page tells, in Sebastian's words. A part without an
 * answer is left out of the page.
 */
export interface CaseStudy {
  problem?: string;
  contribution?: string;
  decision?: string;
  change?: string;
}

export interface Project {
  id: string;
  title: string;
  tagline: string;
  description: string;
  year?: string;
  role: string;
  /** Prize or placement, when the project won one. */
  award?: string;
  /** The project's real interface. */
  media: ImageMedia | VideoMedia;
  /**
   * The same interface in use. A project with one gets a television: a silent
   * 4:3 loop of 8 to 15 seconds in public/room/clips, with a still beside it.
   * Without `src` the television keeps showing the still.
   */
  clip?: { src?: string; poster: string; alt: string };
  /** Optional second view of the figure. */
  model?: ModelId;
  /** Once it has any part, the figure on the home page links to /work/[id]. */
  caseStudy?: CaseStudy;
  techStack: string[];
  githubUrl?: string;
  liveUrl?: string;
  /** Label for the live link; defaults to "Open live". */
  liveLabel?: string;
}

/** The figures, in order. */
export const projects: Project[] = [
  {
    id: "stuffplus",
    title: "Stuff+ 2240",
    tagline: "Pitch analytics for the Diablos Rojos.",
    description:
      "Winning entry at the ISAC Sports Analytics Hackathon. I helped filter and process three seasons of LMB pitch-by-pitch Trackman data so the model could be trained and validated, then built the React interface and a three.js 3D lab for exploring how each pitch behaves.",
    year: "2026",
    role: "Data processing · Frontend & 3D",
    award: "1st place — ISAC Sports Analytics Hackathon",
    media: {
      type: "image",
      src: "/work/stuffplus.jpg",
      alt: "Stuff+ 2240 pitch simulator, side camera: a 3D ballpark with the pitch path in red, next to the Stuff+ readout and pitch controls.",
      width: 1920,
      height: 1200,
      mobile: { src: "/work/stuffplus-mobile.jpg", width: 780, height: 976 },
    },
    clip: {
      src: "/room/clips/stuffplus.mp4",
      poster: "/room/clips/stuffplus.jpg",
      alt: "The pitch simulator switching between the catcher's, side and broadcast cameras, and from a fastball to a sweeper.",
    },
    model: "pitch",
    techStack: ["React", "three.js", "Trackman data", "Vercel"],
    githubUrl: "https://github.com/JoahanMorales/stuffplus2240",
    liveUrl: "https://stuffplus2240.vercel.app/",
    liveLabel: "Open demo",
  },
  {
    id: "railsense",
    title: "RailSense",
    tagline: "Rail networks, read by machine.",
    description:
      "Built in 24 hours at the Mobility & AI Hackathon: a system that uses computer vision to digitize railway maps and NLP to process social media and internal reports, comparing the rail systems of Vienna and Mexico City. I built the frontend.",
    year: "2025",
    role: "Frontend developer",
    award: "Open Source Winner — Mobility & AI Hackathon",
    media: {
      type: "image",
      src: "/work/railsense.jpg",
      alt: "RailSense dashboard for the Mexico City metro, with views for the heat map, map import, city comparison and complaint trends.",
      width: 1920,
      height: 1200,
      mobile: { src: "/work/railsense-mobile.jpg", width: 780, height: 976 },
    },
    clip: {
      src: "/room/clips/railsense.mp4",
      poster: "/room/clips/railsense.jpg",
      alt: "The dashboard moving from the metro heat map to the city comparison, the complaint trends and the global index.",
    },
    model: "rail",
    techStack: [
      "Next.js",
      "TypeScript",
      "Tailwind CSS",
      "Recharts",
      "FastAPI",
      "OpenCV",
      "EasyOCR",
      "NLP",
    ],
    githubUrl: "https://github.com/AxolutionsDevs/MobilityAI-Hackaton",
  },
  {
    id: "diskfull",
    title: "DiskFull",
    tagline: "Your Mac isn't full. It's messy.",
    description:
      "A free, native disk cleaner for macOS. It maps the disk folder by folder, sorts what can go by risk, and sends everything to the Trash instead of deleting it.",
    year: "2026",
    role: "Design & development",
    media: {
      type: "image",
      src: "/work/diskfull.jpg",
      alt: "DiskFull disk map: every folder drawn as a block sized by the space it takes, with the biggest items listed on the right.",
      width: 1800,
      height: 1202,
    },
    clip: {
      src: "/room/clips/diskfull.mp4",
      poster: "/room/clips/diskfull.jpg",
      alt: "The disk map drilling into a folder, then the cleanup list sorted by risk and 6.2 GB freed.",
    },
    techStack: ["SwiftUI", "macOS"],
    liveUrl: "https://diskfull.pages.dev",
    liveLabel: "Visit site",
  },
  {
    id: "luchador",
    title: "Steal a Luchador!",
    tagline: "A published Roblox experience.",
    description:
      "A Roblox game I developed and published, implementing most of its core functionality independently: user interfaces and game logic, client–server communication through RemoteEvents, and player progress saved with DataStoreService.",
    year: "2026",
    role: "Game developer",
    media: {
      type: "image",
      src: "/work/luchador.jpg",
      alt: "Steal a Luchador! key art: a Roblox character runs from masked wrestlers with a glowing egg.",
      width: 768,
      height: 432,
    },
    clip: {
      src: "/room/clips/luchador.mp4",
      poster: "/room/clips/luchador.jpg",
      alt: "The player steals an egg, runs from the wrestler who wakes up and escapes, then opens the training upgrades, the season pass and the shop.",
    },
    techStack: ["Roblox Studio", "Luau", "RemoteEvents", "DataStoreService"],
    liveUrl: "https://www.roblox.com/games/119704902099957/Steal-a-Luchador",
    liveLabel: "Play on Roblox",
  },
  {
    id: "uxersii",
    title: "UxerSii",
    tagline: "Less food waste, by donation and detection.",
    description:
      "Recorded usability tests cut interaction times by 30%. An app that reduces food waste through donations and AI detection of the condition of fruit and vegetables from a photo. I designed and built the whole responsive React frontend, then wired it to the backend and the model. In 2026 I redesigned its landing page.",
    year: "2024",
    role: "Frontend developer",
    award: "3rd place nationwide — Best High School Prototype",
    media: {
      type: "image",
      src: "/work/uxersii.jpg",
      alt: "UxerSii home page: a banner about rescuing food above a row of food categories.",
      width: 1920,
      height: 1200,
      mobile: { src: "/work/uxersii-mobile.jpg", width: 780, height: 976 },
    },
    clip: {
      src: "/room/clips/uxersii.mp4",
      poster: "/room/clips/uxersii.jpg",
      alt: "The redesigned landing page: a market stall, a photo of an apple that rots as a slider moves, and a map of the pickup points.",
    },
    model: "crate",
    techStack: ["React", "AI image detection", "Usability testing"],
    liveUrl: "https://github.com/Seebaastiaan/uxersii-redesign",
    liveLabel: "See the redesign",
  },
  {
    id: "learnquest",
    title: "LearnQuest",
    tagline: "Gamified exam prep, end-to-end.",
    description:
      "A Duolingo-style learning platform for the UNAM entrance exam. More than 500 exercises, an SM-2 spaced-repetition engine, XP, lives and daily streaks — behind Google OAuth and Row Level Security on a Supabase-backed progress engine.",
    year: "2025",
    role: "Solo product engineer",
    media: {
      type: "image",
      src: "/work/learnquest.jpg",
      alt: "LearnQuest learning path for mathematics: a zigzag of lessons with the first one open, subject tabs and daily missions.",
      width: 1920,
      height: 1200,
      mobile: { src: "/work/learnquest-mobile.jpg", width: 780, height: 976 },
    },
    model: "steps",
    techStack: [
      "Next.js",
      "TypeScript",
      "Supabase",
      "PostgreSQL",
      "Zustand",
      "KaTeX",
    ],
    githubUrl: "https://github.com/Seebaastiaan/LearnQuest",
    liveUrl: "https://learn-quest-theta.vercel.app",
  },
];

/**
 * The three questions on the tape recorder. An answer without `audio` shows a
 * placeholder; the captions are required as soon as there is one.
 */
export interface TapeQuestion {
  question: string;
  answer?: {
    /** Recorded by Sebastian: a file in public/room/tape. */
    audio: string;
    /** What is being said, from each second on. */
    captions: { at: number; text: string }[];
  };
}

export const tape: TapeQuestion[] = [
  { question: "Tell me about yourself." },
  { question: "Walk me through something you built." },
  { question: "Why frontend?" },
];

/** Listed in brief under the figures. */
export const moreWork: Project[] = [
  {
    id: "iavoy",
    title: "IA Voy",
    tagline: "Code quality reports for Python repositories.",
    description:
      "A team project that clones a Git repository, runs its analyzers and scores the result. I built the analysis job engine: the endpoint that starts a job, the background worker, and live progress over WebSocket.",
    year: "2026",
    role: "Backend, analysis jobs (team project)",
    media: {
      type: "image",
      src: "/work/iavoy.jpg",
      alt: "IA Voy report with demo data: an overall score, scores for security, tests and good practices, and the list of findings.",
      width: 1920,
      height: 1200,
    },
    techStack: ["FastAPI", "Python", "WebSocket", "React"],
    githubUrl: "https://github.com/Seebaastiaan/IA-code-analy",
  },
  {
    id: "mindfulspace",
    title: "MindfulSpace",
    tagline: "AI-assisted journaling for emotional clarity.",
    description:
      "A digital psychological journal with a Gemini-powered companion. Daily entries, mood trend analytics, and an empathetic chat surface — wrapped in a clean PWA that runs offline-first.",
    year: "2024",
    role: "Design & engineering",
    media: {
      type: "image",
      src: "/work/mindfulspace.jpg",
      alt: "MindfulSpace demo dashboard with journal streak, wellbeing score and recent entries tagged by mood.",
      width: 1920,
      height: 1200,
    },
    techStack: [
      "Next.js",
      "TypeScript",
      "Firebase",
      "Gemini API",
      "Material-UI",
      "Tailwind CSS",
    ],
    githubUrl: "https://github.com/Seebaastiaan/MindfulSpace",
    liveUrl: "https://pwa-psycho.vercel.app",
  },
];

/** The interface shown on the cover, as Fig. 0. */
export const cover: { href: string; caption: string; media: ImageMedia } = {
  href: "#stuffplus",
  caption: "Stuff+ 2240, pitch simulator, catcher's view.",
  media: {
    type: "image",
    src: "/work/stuffplus-catcher.jpg",
    alt: "Stuff+ 2240 pitch simulator seen from behind the plate: a batter, the strike zone and the ball's path in a 3D ballpark, next to the Stuff+ readout.",
    width: 1920,
    height: 1200,
  },
};

export const skills: { group: string; items: string[] }[] = [
  {
    group: "Languages",
    items: ["Python", "SQL", "JavaScript", "TypeScript", "Java", "C", "Luau"],
  },
  {
    group: "Development",
    items: [
      "React",
      "Next.js",
      "Django",
      "Tailwind CSS",
      "REST APIs",
      "Roblox Studio",
    ],
  },
  {
    group: "Data & AI",
    items: [
      "PostgreSQL",
      "Supabase",
      "Firebase",
      "pandas",
      "scikit-learn",
      "LightGBM",
      "Computer Vision",
      "NLP",
      "LLM APIs",
      "n8n",
    ],
  },
  {
    group: "Tools & cloud",
    items: [
      "Git",
      "GitHub",
      "pytest",
      "Vitest",
      "Docker",
      "Linux",
      "Google Cloud",
      "Vercel",
      "Cloudflare Pages",
    ],
  },
];

export const navigation = [
  { label: "Work", href: "/work#figures" },
  { label: "Materials", href: "/work#materials" },
  { label: "Contact", href: "/work#contact" },
];
