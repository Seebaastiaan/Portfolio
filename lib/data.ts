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
  | "ring"
  | "steps"
  | "journal";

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
  /** Optional second view of the figure. */
  model?: ModelId;
  techStack: string[];
  githubUrl?: string;
  liveUrl?: string;
  /** Label for the live link; defaults to "Open live". */
  liveLabel?: string;
}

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
    model: "pitch",
    techStack: ["React", "three.js", "Trackman data", "Vercel"],
    githubUrl: "https://github.com/JoahanMorales/stuffplus2240",
    liveUrl: "https://stuffplus2240.vercel.app/",
    liveLabel: "Open demo",
  },
  {
    id: "learnquest",
    title: "LearnQuest",
    tagline: "Gamified exam prep, end-to-end.",
    description:
      "A Duolingo-style learning platform for the UNAM entrance exam. Around 1,000 exercises, an SM-2 spaced-repetition engine, XP, lives and daily streaks — behind Google OAuth and Row Level Security on a Supabase-backed progress engine.",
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
      mobile: { src: "/work/mindfulspace-mobile.jpg", width: 780, height: 976 },
    },
    model: "journal",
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
      alt: "RailSense trends view for the Mexico City metro: most critical stations, complaints by line and comments for Mixcoac station.",
      width: 1920,
      height: 1200,
      mobile: { src: "/work/railsense-mobile.jpg", width: 780, height: 976 },
    },
    model: "rail",
    techStack: ["Frontend", "Computer Vision", "NLP"],
    githubUrl: "https://github.com/AxolutionsDevs/MobilityAI-Hackaton",
  },
  {
    id: "uxersii",
    title: "UxerSii",
    tagline: "Less food waste, by donation and detection.",
    description:
      "An app that reduces food waste through donations and AI detection of the condition of fruit and vegetables from a photo. I designed and built the whole responsive React frontend, wired it to the backend and the model, and ran recorded usability tests that cut interaction times by 30%.",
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
    model: "crate",
    techStack: ["React", "AI image detection", "Usability testing"],
  },
  {
    id: "luchador",
    title: "Steal a Luchador!",
    tagline: "A published Roblox experience.",
    description:
      "A Roblox game I developed and published, implementing most of its core functionality independently: user interfaces and game logic, client–server communication through RemoteEvents, and player progress saved with DataStoreService.",
    role: "Game developer",
    media: {
      type: "image",
      src: "/work/luchador.jpg",
      alt: "Steal a Luchador! key art: a Roblox character runs from masked wrestlers with a glowing egg.",
      width: 768,
      height: 432,
    },
    model: "ring",
    techStack: ["Roblox Studio", "Luau", "RemoteEvents", "DataStoreService"],
    liveUrl: "https://www.roblox.com/games/119704902099957/Steal-a-Luchador",
    liveLabel: "Play on Roblox",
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
  { label: "Work", href: "#work" },
  { label: "Materials", href: "#materials" },
  { label: "Contact", href: "#contact" },
];
