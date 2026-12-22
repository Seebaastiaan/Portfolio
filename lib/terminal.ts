/** The computer behind the chair: what each command answers. */
import { personalInfo, projects, socialLinks } from "./data";
import { found, secrets } from "./secrets";

export type Line = string | { text: string; href: string };

export interface Reply {
  lines: Line[];
  /** What happens in the room besides the answer. */
  action?:
    | { type: "open"; id: string }
    | { type: "visit"; href: string }
    | { type: "clear" }
    | { type: "exit" };
}

export const greeting: Line[] = [
  "You found the computer. Nobody ever looks behind the chair.",
  "Type help to see what it can do.",
];

const names: Record<string, string> = {
  help: "this list",
  ls: "every project in the room",
  "open <project>": "turn to its television",
  resume: "the résumé, as a PDF",
  contact: "where to write",
  whoami: "in case you forgot",
  "sudo hire sebastian": "only for interviewers",
  exit: "step away from the desk",
};

const bare = (href: string) =>
  href.replace(/^mailto:/, "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const link = (href: string): Line => ({ text: bare(href), href });

const lost = [
  (word: string) => `${word}: not found. I looked under the desk too.`,
  (word: string) => `${word}: not a command yet. Good name for one, though.`,
  (word: string) => `${word}: never heard of it, and I live in this computer.`,
];

const commands: Record<string, (args: string[]) => Reply> = {
  help: () => ({
    lines: Object.entries(names).map(
      ([name, what]) => `${name.padEnd(21)}${what}`,
    ),
  }),
  ls: () => ({
    lines: projects
      .filter(({ clip }) => clip)
      .map(({ id, tagline }) => `${id.padEnd(12)}${tagline}`),
  }),
  open: ([id]) => {
    if (!id) return { lines: [`Open what? Try: open ${projects[0].id}`] };
    const project = projects.find((p) => p.id === id.toLowerCase());
    if (!project) {
      return {
        lines: [`No project called ${id}. I checked twice. ls has them all.`],
      };
    }
    return {
      lines: [`Turning to ${project.title}.`],
      action: { type: "open", id: project.id },
    };
  },
  resume: () => ({
    lines: ["Opening it in a new tab. If it hides:", { text: "Resume.pdf", href: socialLinks.resume }],
    action: { type: "visit", href: socialLinks.resume },
  }),
  contact: () => ({
    lines: [
      link(socialLinks.email),
      link(socialLinks.linkedin),
      link(socialLinks.github),
    ],
  }),
  whoami: () => ({
    lines: [
      "The interviewer. You ask the questions here.",
      `The one answering is ${personalInfo.name}, ${personalInfo.role}, ${personalInfo.location}.`,
      `${personalInfo.status}.`,
    ],
  }),
  hire: () => ({
    lines: ["Permission denied: a decision this good needs sudo."],
  }),
  sudo: (args) =>
    args.join(" ").toLowerCase() === "hire sebastian"
      ? {
          lines: [
            "[sudo] password for interviewer: accepted, you had it all along.",
            "Excellent call. The next step is one email:",
            {
              text: personalInfo.email,
              href: `${socialLinks.email}?subject=${encodeURIComponent("sudo hire sebastian")}`,
            },
          ],
        }
      : { lines: ["sudo does one thing here, and it starts with hire."] },
  clear: () => ({ lines: [], action: { type: "clear" } }),
  // Not in help: whoever tries them deserves an answer.
  secrets: () => {
    const count = found.get().length;
    return {
      lines: [
        `${count} of ${secrets.length} found.`,
        count === secrets.length
          ? "None left. You should be the one being interviewed."
          : "Touch things. Start with the lamp, or with something round.",
      ],
    };
  },
  coffee: () => ({
    lines: ["  ( (", "   ) )", " ........", " |      |]", " \\      /", "  `----'", "Black, no bugs."],
  }),
  sl: () => ({
    lines: [
      "    ____    ______  ______  ______",
      " __/ oo |__|      ||      ||      |",
      "|_______|__|______||______||______|",
      "  O   O      O  O    O  O    O  O",
      "You meant ls. RailSense liked it, though.",
    ],
  }),
  vim: () => ({ lines: ["Opened and closed for you. You’re welcome."] }),
  rm: () => ({
    lines: ["Moved to the Trash instead. DiskFull taught this computer manners."],
  }),
  date: () => ({
    lines: [
      new Date().toLocaleString("en", { dateStyle: "full", timeStyle: "short" }),
      "A good day to answer an email.",
    ],
  }),
  exit: () => ({ lines: ["Mind the chair."], action: { type: "exit" } }),
};

export function run(input: string): Reply {
  const [word = "", ...args] = input.trim().split(/\s+/);
  if (!word) return { lines: [] };
  const name = word.toLowerCase();
  if (Object.hasOwn(commands, name)) return commands[name](args);
  return {
    lines: [lost[word.length % lost.length](word), "help lists what I do know."],
  };
}

const sentences = [
  ...Object.keys(commands).filter((name) => Object.hasOwn(names, name)),
  ...projects.map(({ id }) => `open ${id}`),
  "sudo hire sebastian",
];

/** What Tab makes of a half-written line: the longest part that is certain. */
export function complete(input: string): { value: string; options: string[] } {
  const start = input.trimStart().toLowerCase();
  const options = start ? sentences.filter((s) => s.startsWith(start)) : [];
  if (options.length === 0) return { value: input, options };
  let value = options[0];
  for (const option of options) {
    while (!option.startsWith(value)) value = value.slice(0, -1);
  }
  return { value, options };
}
