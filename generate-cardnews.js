// Generates today's diet card-news (6 slides) from the rotating topic list,
// renders each slide to a 1080x1350 PNG with Puppeteer, and sends them to Telegram.
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");
const topics = require("./topics.js");

const FONT_LINK = `<link rel="stylesheet" as="style" crossorigin
  href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css" />`;

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1080px; height: 1350px; overflow: hidden; }
  body { font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; }
  .title { font-weight: 800; } /* Pretendard ExtraBold */
  .body-copy { font-weight: 500; } /* Pretendard Medium */
`;

function dayOfYear(d) {
  const start = new Date(d.getFullYear(), 0, 0);
  const diff = d - start;
  return Math.floor(diff / 86400000);
}

function pickTopic() {
  const today = new Date();
  const idx = dayOfYear(today) % topics.length;
  return { topic: topics[idx], dateStr: today.toISOString().slice(0, 10) };
}

function coverSlide(t) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">${FONT_LINK}<style>${BASE_CSS}
  body { background: linear-gradient(160deg, #013a52, #00B5EF); color: #fff;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; position: relative; padding: 100px; }
  .eyebrow { font-size: 34px; letter-spacing: 6px; color: #c9a24b; font-weight: 700; margin-bottom: 46px; }
  h2 { font-size: 78px; line-height: 1.4; }
  p { margin-top: 46px; font-size: 38px; color: rgba(255,255,255,0.88); line-height: 1.6; }
  .handle { position: absolute; bottom: 64px; right: 70px; font-size: 32px; color: rgba(255,255,255,0.75); font-weight: 600; }
  </style></head><body>
  <div class="eyebrow">${t.eyebrow}</div>
  <h2 class="title">${t.title.join("<br>")}</h2>
  <p class="body-copy">${t.sub.join("<br>")}</p>
  <div class="handle">@tomy__atomy</div>
  </body></html>`;
}

function pointSlide(p, num, total) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">${FONT_LINK}<style>${BASE_CSS}
  body { background: #ffffff; color: #16232b; display: flex; flex-direction: column;
    justify-content: center; padding: 110px 100px; position: relative; border: 6px solid #bdeeff; }
  .num { position: absolute; top: 70px; right: 84px; font-size: 30px; color: #6b7680; font-weight: 600; }
  .tag { display: inline-block; background: #bdeeff; color: #00688f; font-size: 32px; font-weight: 700;
    padding: 16px 36px; border-radius: 999px; margin-bottom: 54px; width: fit-content; }
  .headline { font-size: 66px; line-height: 1.4; margin-bottom: 54px; }
  .body-copy { font-size: 42px; color: #6b7680; line-height: 1.7; }
  .body-copy b { color: #00688f; }
  </style></head><body>
  <div class="num">${num}/${total}</div>
  <div class="tag">${p.tag}</div>
  <div class="headline title">${p.headline.join("<br>")}</div>
  <div class="body-copy">${p.body}</div>
  </body></html>`;
}

function tipsSlide(t, num, total) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">${FONT_LINK}<style>${BASE_CSS}
  body { background: #013a52; color: #fff; display: flex; flex-direction: column;
    justify-content: center; padding: 110px 100px; position: relative; }
  .num { position: absolute; top: 70px; right: 84px; font-size: 30px; color: rgba(255,255,255,0.6); font-weight: 600; }
  h3 { font-size: 60px; margin-bottom: 60px; color: #c9a24b; }
  ul { list-style: none; }
  li { font-size: 42px; line-height: 1.6; margin-bottom: 40px; padding-left: 66px; position: relative; }
  li::before { content: "✓"; position: absolute; left: 0; color: #bdeeff; font-weight: 800; }
  </style></head><body>
  <div class="num">${num}/${total}</div>
  <h3 class="title">오늘의 핵심 요약</h3>
  <ul class="body-copy">${t.tips.map((x) => `<li>${x}</li>`).join("")}</ul>
  </body></html>`;
}

function ctaSlide() {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">${FONT_LINK}<style>${BASE_CSS}
  body { background: linear-gradient(160deg, #00B5EF, #00688f); color: #fff; display: flex;
    flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 100px; }
  h3 { font-size: 62px; margin-bottom: 44px; }
  p { font-size: 40px; margin-bottom: 20px; color: rgba(255,255,255,0.92); }
  .bio { margin-top: 56px; font-size: 32px; color: rgba(255,255,255,0.75); line-height: 1.8; }
  </style></head><body>
  <h3 class="title">매일 아침, 팩트로 알려드릴게요</h3>
  <p class="body-copy">팔로우하고 다이어트 꿀팁 받아보세요 🩵</p>
  <div class="bio body-copy">
    @tomy__atomy<br>
    애터미 알려주는 남자 · 생필품 제대로 알려드립니다<br>
    다이어트는 팩트로 알려드립니다
  </div>
  </body></html>`;
}

async function main() {
  const { topic, dateStr } = pickTopic();
  const outDir = path.join(__dirname, "output", dateStr);
  fs.mkdirSync(outDir, { recursive: true });

  const slidesHtml = [
    coverSlide(topic),
    ...topic.points.map((p, i) => pointSlide(p, i + 1, topic.points.length + 1)),
    tipsSlide(topic, topic.points.length + 1, topic.points.length + 1),
    ctaSlide(),
  ];

  slidesHtml.forEach((html, i) => {
    fs.writeFileSync(path.join(outDir, `slide${i + 1}.html`), html, "utf8");
  });

  const captionText = `${topic.caption}\n\n${topic.hashtags}`;
  fs.writeFileSync(path.join(outDir, "caption.txt"), captionText, "utf8");

  const browser = await puppeteer.launch({ args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1350 });

  const pngPaths = [];
  for (let i = 0; i < slidesHtml.length; i++) {
    const file = path.join(outDir, `slide${i + 1}.html`);
    await page.goto("file://" + file, { waitUntil: "networkidle0" });
    const pngPath = path.join(outDir, `slide${i + 1}.png`);
    await page.screenshot({ path: pngPath });
    pngPaths.push(pngPath);
  }
  await browser.close();

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.log("No Telegram credentials set — skipping send. Files are in", outDir);
    return;
  }

  for (const p of pngPaths) {
    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("photo", new Blob([fs.readFileSync(p)]), path.basename(p));
    const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: "POST",
      body: form,
    });
    const json = await res.json();
    if (!json.ok) throw new Error("sendPhoto failed: " + JSON.stringify(json));
    console.log("sent", p);
  }

  const capForm = new FormData();
  capForm.append("chat_id", chatId);
  capForm.append("text", captionText);
  const capRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    body: capForm,
  });
  const capJson = await capRes.json();
  if (!capJson.ok) throw new Error("sendMessage failed: " + JSON.stringify(capJson));
  console.log("caption sent");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
