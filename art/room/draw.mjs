/**
 * Draws the room's own textures: labels, notes, the map, the mask, the city.
 *
 *   node draw.mjs
 */
import { chromium } from "playwright-core"; import { readFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url)); const REPO = join(HERE, "../../assets/fonts/"); const OUT = join(HERE, "textures");
const f64 = f => readFileSync(REPO + f).toString("base64");
const css = `@font-face{font-family:A;src:url(data:font/ttf;base64,${f64("Archivo-Expanded-Light.ttf")})}@font-face{font-family:M;src:url(data:font/ttf;base64,${f64("IBMPlexMono-Medium.ttf")})}*{box-sizing:border-box;margin:0}body{font-family:M;color:#1b2b9b;background:#f3f3ee}`;
const b = await chromium.launch({ channel: "chrome" });
const make = async (name, w, h, html, script) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<style>${css}</style>${html}`); await p.evaluate(() => document.fonts.ready); if (script) await p.evaluate(script); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${name}.png` }); await p.close(); console.log(name); };
const grid = `background-image:linear-gradient(#1b2b9b14 1px,transparent 1px),linear-gradient(90deg,#1b2b9b14 1px,transparent 1px);background-size:32px 32px`;

// Clipboard: the visitor's own notes. They are the interviewer.
const line = (l, v = "") => `<div style="display:flex;border-bottom:2px solid #1b2b9b;padding:14px 0 8px;font-size:25px"><span style="opacity:.65;width:210px">${l}</span><span>${v}</span></div>`;
await make("clipboard", 768, 1086, `<div style="padding:120px 60px 40px;height:100%;${grid}"><div style="font:52px A;letter-spacing:-1px">Interview notes</div><div style="margin-top:26px">${line("CANDIDATE", "Sebastian Jara")}${line("ROLE", "Frontend Engineer")}${line("BASED", "Mexico City")}${line("EVIDENCE", "5 screens")}</div><div style="margin-top:44px;font-size:25px">NOTES</div>${'<div style="border-bottom:1px solid #1b2b9b66;height:58px"></div>'.repeat(7)}</div>`);

await make("folder", 1024, 1400, `<div style="height:100%;background:#e9e4d2;position:relative"><div style="position:absolute;left:0;right:0;top:0;height:64px;background:#1b2b9b"></div><div style="position:absolute;left:0;right:0;top:64px;height:14px;background:#e2412b"></div>
<div style="position:absolute;left:120px;right:120px;top:300px;background:#f3f3ee;border:5px solid #1b2b9b;padding:44px 48px"><div style="font-size:34px">FILE NO.</div><div style="font:150px A;letter-spacing:-6px;line-height:1.1;white-space:nowrap">SJ—001</div><div style="border-top:4px solid #1b2b9b;margin-top:26px;padding-top:26px;font-size:38px;line-height:1.5">SEBASTIAN JARA<br>FRONTEND ENGINEER</div></div>
<div style="position:absolute;right:120px;bottom:190px;border:8px solid #e2412b;color:#e2412b;font-size:56px;padding:18px 30px;transform:rotate(-7deg);opacity:.85;text-align:center;line-height:1.15">AVAILABLE<br>FOR HIRE</div></div>`);

// An invented network: no real city, no real line names.
const st = (x, y, big) => `<circle cx="${x}" cy="${y}" r="${big ? 15 : 9}" fill="#f3f3ee" stroke="#1b2b9b" stroke-width="${big ? 6 : 4}"/>`;
const L = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/>`;
await make("railmap", 1536, 1100, `<svg viewBox="0 0 1536 1100" width="1536" height="1100" style="display:block;${grid}">
<rect x="26" y="26" width="1484" height="1048" fill="none" stroke="#1b2b9b" stroke-width="5"/>
${L("M120 820H420L640 600H1010L1220 390H1420", "#1b2b9b")}${L("M200 180V420L420 640V980", "#e2412b")}${L("M120 300H520L800 580V980", "#3f8f6b")}${L("M640 130V400L860 620H1260L1420 780", "#d99a1c")}${L("M960 130V330L1220 590V960", "#7a4fa3")}
${[[120,820],[270,820],[420,820],[530,710],[750,600],[900,600],[1110,500],[1320,390],[1420,390],[200,180],[200,300,1],[310,530],[420,740],[420,980],[370,300],[520,300],[640,420,1],[800,720],[800,850],[800,980],[640,130],[640,260],[1060,620],[1420,780],[960,130],[960,250],[1090,460,1],[1220,720],[1220,840],[1220,960],[800,600,1],[1220,610,1]].map(a => st(...a)).join("")}
<text x="70" y="104" font-family="A" font-size="46" fill="#1b2b9b">Rail network, imaginary city</text>
<g font-family="M" font-size="21" fill="#1b2b9b"><text x="1130" y="1040">SHEET 02 / NOT TO SCALE</text>${[["Mirador",145,865],["Cantera",436,735],["Las Norias",220,290],["Faro",655,120],["Tres Puentes",975,120],["Molino",1335,375],["El Tajo",815,975],["Lomas",1238,955],["Central",818,585],["Azulejos",1238,650],["Ocaso",1330,835],["Vidrio",438,975]].map(([t, x, y]) => `<text x="${x}" y="${y}">${t}</text>`).join("")}</g></svg>`);

await make("plates", 2560, 132, `<div style="display:flex;height:100%;background:#f3f3ee">${["Stuff+ 2240", "RailSense", "DiskFull", "Steal a<br>Luchador!", "UxerSii"].map((t, i) => `<div style="width:512px;height:132px;border:7px solid #1b2b9b;font:54px A;letter-spacing:-2px;display:flex;align-items:center;line-height:1"><b style="background:#1b2b9b;color:#f3f3ee;align-self:stretch;width:96px;display:grid;place-items:center;margin-right:20px;font:76px A">${i + 1}</b><span style="font-size:${t.includes("<br>") ? 46 : 54}px">${t}</span></div>`).join("")}</div>`);
await make("hdd", 512, 340, `<div style="padding:22px;height:100%;font-size:21px;line-height:1.35"><div style="font:58px A;letter-spacing:-2px">2240 MB</div>FULL, OR JUST MESSY<div style="margin-top:14px;height:64px;background:repeating-linear-gradient(90deg,#1b2b9b 0 5px,transparent 5px 9px,#1b2b9b 9px 11px,transparent 11px 19px)"></div><div style="margin-top:12px;color:#c9321d">MAP BEFORE YOU DELETE</div></div>`);
await make("vu", 512, 256, `<div style="height:100%;background:#ffd68a;color:#2a1a08;position:relative;overflow:hidden"><svg viewBox="0 0 512 256" width="512" height="256"><path d="M70 170A230 230 0 0 1 350 96" fill="none" stroke="#2a1a08" stroke-width="6"/><path d="M350 96A230 230 0 0 1 442 170" fill="none" stroke="#c9321d" stroke-width="14"/><path d="M256 330L170 80" stroke="#2a1a08" stroke-width="5"/><text x="225" y="215" font-family="M" font-size="44">VU</text></svg></div>`);

// The egg everyone is running from in Steal a Luchador!, unrolled.
const zig = (y, c) => `<path d="M0 ${y}${Array.from({ length: 17 }, (_, i) => `L${i * 64} ${y + (i % 2 ? 26 : -26)}`).join("")}V512H0Z" fill="${c}"/>`;
await make("egg", 1024, 512, `<svg viewBox="0 0 1024 512" width="1024" height="512" style="display:block"><rect width="1024" height="512" fill="#ff2d2d"/>${[[150, "#ff8a00"], [205, "#ffe500"], [260, "#3ee04a"], [315, "#19b8ff"], [370, "#7a3cff"], [425, "#ff37b4"]].map(([y, c]) => zig(y, c)).join("")}</svg>`);

// The luchador mask, unwrapped from the front. An original design.
await make("mask", 1024, 1024, `<svg viewBox="0 0 1024 1024" width="1024" height="1024" style="display:block"><rect width="1024" height="1024" fill="#1b2b9b"/>
<path d="M512 0L560 250L512 330L464 250Z" fill="#e2412b"/><path d="M512 330L700 210L930 300L900 470L720 560L560 500L512 560L464 500L304 560L124 470L94 300L324 210Z" fill="#f3f3ee"/>
<path d="M590 420C640 340 780 320 850 360C840 450 720 510 620 480Z" fill="#e2412b"/><path d="M434 420C384 340 244 320 174 360C184 450 304 510 404 480Z" fill="#e2412b"/>
<path d="M622 428C665 372 760 358 812 380C796 436 706 474 636 460Z" fill="#050508"/><path d="M402 428C359 372 264 358 212 380C228 436 318 474 388 460Z" fill="#050508"/>
<path d="M512 560L560 620L512 660L464 620Z" fill="#e2412b"/><path d="M340 760C400 690 624 690 684 760C640 860 384 860 340 760Z" fill="#f3f3ee"/><path d="M392 764C440 726 584 726 632 764C596 816 428 816 392 764Z" fill="#050508"/>
<path d="M0 560L180 640L60 760L0 740ZM1024 560L844 640L964 760L1024 740Z" fill="#e2412b"/><g stroke="#0f1a66" stroke-width="5" fill="none"><path d="M512 0V250M0 480L94 470M1024 480L930 470M512 860V1024"/></g></svg>`);

await make("sheet", 1024, 1448, `<div style="height:100%;padding:44px;${grid}"><div style="border:4px solid #1b2b9b;height:100%;padding:44px;position:relative"><div style="font:120px A;letter-spacing:-5px;line-height:.95">Sheet<br>01</div><svg viewBox="0 0 400 420" style="margin-top:50px;width:100%" fill="none" stroke="#1b2b9b" stroke-width="2.4"><path d="M40 330L200 410L360 330L200 250ZM40 330V130L200 50L360 130V330M200 250V50M40 130L200 210L360 130M200 210V410"/><path d="M90 190L170 230V320L90 280Z"/><path stroke="#e2412b" d="M20 330V130M14 130H26M14 330H26"/></svg><div style="position:absolute;right:0;bottom:0;border:4px solid #1b2b9b;border-width:4px 0 0 4px;padding:24px;font-size:26px;line-height:1.5">DRAWN BY S. JARA<br>SCALE 1:1</div></div></div>`);

// The city: haze, hills, towers and out-of-focus lights.
await make("city", 2048, 1024, `<canvas width="2048" height="1024" style="display:block"></canvas>`, () => {
  const c = document.querySelector("canvas"), g = c.getContext("2d"); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const R = (a, b) => a + r() * (b - a);
  let G = g.createLinearGradient(0, 0, 0, 1024); G.addColorStop(0, "#070b1e"); G.addColorStop(.35, "#121a38"); G.addColorStop(.52, "#3a2f42"); G.addColorStop(.6, "#6b4636"); G.addColorStop(.7, "#2b2226"); G.addColorStop(1, "#0a0a10"); g.fillStyle = G; g.fillRect(0, 0, 2048, 1024);
  const hill = (base, amp, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 1024); const ph = R(0, 9); for (let x = 0; x <= 2048; x += 8) g.lineTo(x, base - amp * (.5 + .3 * Math.sin(x / 310 + ph) + .2 * Math.sin(x / 120 + ph * 2))); g.lineTo(2048, 1024); g.fill(); };
  hill(600, 130, "#1c1a2b"); const cols = ["#ffb45e", "#ffd49a", "#ff9440", "#ffe9c9", "#bcd2ff", "#ff6a4a"];
  const dot = (x, y, rad, a, col) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); g.globalAlpha = 1; };
  g.globalCompositeOperation = "lighter"; for (let i = 0; i < 2600; i++) { const x = R(0, 2048), y = 520 + Math.pow(r(), .8) * 170; dot(x, y, R(1, 2.6), R(.15, .7), cols[(r() * 5) | 0]); } g.globalCompositeOperation = "source-over";
  const tower = (x, w, h, col, lit) => { const y = 1024 - h; g.fillStyle = col; g.fillRect(x, y, w, h); for (let yy = y + 12; yy < 1024; yy += 17) for (let xx = x + 7; xx < x + w - 9; xx += 13) if (r() < lit) { g.globalAlpha = R(.35, 1); g.fillStyle = cols[(r() * 5) | 0]; g.fillRect(xx, yy, 7, 9); g.globalAlpha = 1; } };
  for (let i = 0; i < 26; i++) tower(R(-40, 2048), R(60, 130), R(300, 470), "#15141f", .2);
  // A stepped tower with a mast, the one shape everyone in the city knows.
  tower(1290, 150, 540, "#0f1019", .3); tower(1312, 106, 620, "#0f1019", .3); tower(1335, 60, 670, "#10111b", .4); g.fillStyle = "#10111b"; g.fillRect(1361, 250, 8, 110); dot(1365, 250, 7, 1, "#ff4a36");
  for (let i = 0; i < 17; i++) tower(R(-60, 2048), R(90, 200), R(120, 330), "#0b0b12", .16);
  g.globalCompositeOperation = "lighter"; for (let i = 0; i < 260; i++) { const y = R(660, 1010); dot(R(0, 2048), y, R(3, 9), R(.12, .4), cols[(r() * 6) | 0]); }
});
await b.close();
