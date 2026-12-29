/*
  생활 가이드(guide/) 페이지 생성 스크립트

  guide/_src/*.html  (글 본문 원본, 맨 위 <!--meta {...} --> 에 제목·설명·날짜)
      ↓  node scripts/build-guides.mjs
  guide/<slug>.html  (공통 헤더·푸터·광고·구조화데이터가 붙은 완성 페이지)
  guide/index.html   (글 목록)
  sitemap.xml        (계산기 페이지 + 가이드 글 전체, lastmod 자동)

  글을 고치거나 새로 쓸 때는 guide/_src 의 원본만 수정하고 이 스크립트를 다시 실행하세요.
  (_src 폴더는 밑줄로 시작해서 GitHub Pages에 공개되지 않습니다.)
*/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "guide", "_src");
const OUT = path.join(ROOT, "guide");
const SITE = "https://smilemaskl.github.io";
const AD_CLIENT = "ca-pub-4674765308814336";
const AD_SLOT = "3358731394";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function readPosts() {
  return fs
    .readdirSync(SRC)
    .filter((f) => f.endsWith(".html"))
    .map((f) => {
      const raw = fs.readFileSync(path.join(SRC, f), "utf8");
      const m = raw.match(/^<!--meta\s*([\s\S]*?)-->\s*/);
      if (!m) throw new Error(`${f}: 맨 위에 <!--meta {...} --> 블록이 필요합니다`);
      const meta = JSON.parse(m[1]);
      return { slug: f.replace(/\.html$/, ""), ...meta, body: raw.slice(m[0].length) };
    })
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

function head({ title, description, url, type = "article", jsonLd }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta name="robots" content="max-image-preview:large" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="${type}" />
<meta property="og:site_name" content="SmileMaskL의 계산기" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${SITE}/og-image.png" />
<meta name="twitter:card" content="summary" />
<script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
</script>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%A7%AE%3C/text%3E%3C/svg%3E" />
<meta name="theme-color" content="#2563eb" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css" />
<link rel="stylesheet" href="/css/style.css" />
<script>
  try { if (localStorage.getItem("theme") === "dark") document.documentElement.setAttribute("data-theme", "dark"); } catch (e) {}
</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-31C6L04XLC"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  gtag("js", new Date());
  gtag("config", "G-31C6L04XLC");
</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}" crossorigin="anonymous"></script>
</head>
<body>

<header>
  <div class="header-inner">
    <a class="logo" href="/"><span class="logo-mark">🧮</span>SmileMaskL의 계산기</a>
    <nav>
      <a href="/">🏡 Main</a>
      <a href="/salary.html">💰 연봉</a>
      <a href="/retirement.html">🎁 퇴직금</a>
      <a href="/parental.html">👶 육아휴직</a>
      <a href="/propertyTax.html">🏠 재산세</a>
      <a href="/guide/">📚 가이드</a>
    </nav>
    <button id="themeToggle" class="theme-toggle" onclick="toggleTheme()" aria-label="다크모드 전환">🌙</button>
  </div>
</header>
`;
}

const FOOT = `
<footer>
  &copy; 2026 SmileMaskL의 계산기. 본 사이트의 글과 계산 결과는 참고용이며 법적 효력이 없습니다.
  <br /><a href="/about.html">소개</a> · <a href="/guide/">생활 가이드</a> · <a href="/privacy.html">개인정보처리방침</a> · <a href="/terms/">이용약관</a>
</footer>

<script src="/js/common.js"></script>
</body>
</html>
`;

const AD = `
  <div class="ad-slot">
    <ins class="adsbygoogle" style="display:block" data-ad-client="${AD_CLIENT}" data-ad-slot="${AD_SLOT}" data-ad-format="auto" data-full-width-responsive="true"></ins>
    <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
  </div>
`;

function postPage(p, all) {
  const url = `${SITE}/guide/${p.slug}.html`;
  const related = all.filter((o) => o.slug !== p.slug && (p.related || []).includes(o.slug));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description: p.description,
    datePublished: p.date,
    dateModified: p.updated || p.date,
    inLanguage: "ko-KR",
    author: { "@type": "Person", name: "SmileMaskL", url: `${SITE}/about.html` },
    publisher: { "@type": "Organization", name: "SmileMaskL의 계산기", url: `${SITE}/` },
    mainEntityOfPage: url,
    image: `${SITE}/og-image.png`,
  };
  return (
    head({ title: `${p.title} | SmileMaskL의 계산기`, description: p.description, url, jsonLd }) +
    `<main>
  <nav class="breadcrumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="/guide/">생활 가이드</a> › ${esc(p.short || p.title)}</nav>
  <article class="post">
    <h1>${esc(p.title)}</h1>
    <div class="post-meta">작성 ${p.date}${p.updated && p.updated !== p.date ? ` · 수정 ${p.updated}` : ""} · SmileMaskL · 기준 시점: ${esc(p.basis || "2026년")}</div>
${p.body.trim()}
${p.calc ? `\n    <a class="post-cta" href="/${p.calc}">${esc(p.calcLabel || "계산기로 직접 계산해 보기")} →</a>` : ""}
    <p class="post-sources"><strong>알려드립니다.</strong> 이 글은 작성 시점의 법령·고시를 바탕으로 정리한 일반 정보이며, 개인 상황에 따라 실제 금액은 달라질 수 있습니다. 중요한 결정 전에는 표시된 공식 기관에서 최신 기준을 확인하세요. 내용 오류는 <a href="https://github.com/SmileMaskL/smilemaskl.github.io/issues" target="_blank" rel="noopener">GitHub 이슈</a>로 알려주시면 확인 후 고칩니다.</p>
${
  related.length
    ? `    <div class="post-related">
      <h2>함께 읽으면 좋은 글</h2>
      <ul>
${related.map((r) => `        <li><a href="/guide/${r.slug}.html">${esc(r.title)}</a></li>`).join("\n")}
      </ul>
    </div>`
    : ""
}
    <p class="post-cta-sub">지금 신청할 수 있는 정부·지자체 지원금은 <a href="/benefit-hunter/">지원금헌터</a>에서 매일 새로 정리합니다.</p>
  </article>
${AD}
</main>
` +
    FOOT
  );
}

function indexPage(all) {
  const url = `${SITE}/guide/`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "생활 가이드 - 월급·퇴직금·육아휴직·재산세 쉽게 이해하기",
    url,
    inLanguage: "ko-KR",
    hasPart: all.map((p) => ({ "@type": "Article", headline: p.title, url: `${SITE}/guide/${p.slug}.html` })),
  };
  const groups = {};
  for (const p of all) (groups[p.category || "기타"] ||= []).push(p);
  return (
    head({
      title: "생활 가이드 - 월급·퇴직금·육아휴직·재산세 쉽게 이해하기 | SmileMaskL의 계산기",
      description: "4대보험 공제, 연봉별 실수령액, 퇴직금·퇴직연금, 육아휴직 급여, 재산세, 최저임금, 연말정산을 2026년 기준 예시와 표로 정리한 생활 가이드입니다.",
      url,
      type: "website",
      jsonLd,
    }) +
    `<section class="hero"><div class="hero-inner">
  <h1>📚 생활 가이드</h1>
  <p>계산기 결과가 왜 그렇게 나오는지, 제도의 원리와 실제 예시로 풀어 설명합니다</p>
</div></section>
<main>
  <div class="guide-list">
    <a class="guide-item" href="/refund.html"><h3>부분 취소 후 카드 환불액 계산하기 →</h3><p>2만 원을 반품했는데 카드에는 1만 2천 원만 취소됐다면? 배송비, 쿠폰과 포인트의 차액을 주문서와 대조해 보세요.</p></a>
    <p style="text-align:left; line-height:1.75; margin:0 0 6px;">계산기는 숫자를 알려주지만, 그 숫자가 어떻게 나왔는지와 내가 무엇을 확인해야 하는지는 알려주지 않습니다. 이 가이드는 직장인과 집주인이 자주 묻는 질문을 법령과 공식 고시를 근거로 정리하고, 사이트의 계산기와 같은 공식으로 계산한 예시 표를 함께 담았습니다. 글마다 작성일과 기준 시점을 표시하고, 기준이 바뀌면 고쳐 씁니다.</p>
${Object.entries(groups)
  .map(
    ([cat, ps]) => `    <h2 class="section-title" style="text-align:left;">${esc(cat)}</h2>
${ps
  .map(
    (p) => `    <a class="guide-item" href="/guide/${p.slug}.html">
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.description)}</p>
    </a>`
  )
  .join("\n")}`
  )
  .join("\n")}
  </div>
</main>
` +
    FOOT
  );
}

function sitemap(all) {
  const today = new Date().toISOString().slice(0, 10);
  const lastmodOf = (rel) => {
    // 실제 마지막 커밋 날짜를 사용 (git clone 직후 파일 수정시각은 모두 오늘이라 부정확)
    try {
      const d = execFileSync("git", ["log", "-1", "--format=%cs", "--", rel], { cwd: ROOT, encoding: "utf8" }).trim();
      return d || today;
    } catch {
      return today;
    }
  };
  const pages = [
    ["/", "index.html"],
    ["/pay-compare.html", "pay-compare.html"],
    ["/refund.html", "refund.html"],
    ["/salary.html", "salary.html"],
    ["/retirement.html", "retirement.html"],
    ["/parental.html", "parental.html"],
    ["/propertyTax.html", "propertyTax.html"],
    ["/guide/", null, all.reduce((m, p) => ((p.updated || p.date) > m ? p.updated || p.date : m), "")],
    ...all.map((p) => [`/guide/${p.slug}.html`, null, p.updated || p.date]),
    ["/about.html", "about.html"],
    ["/privacy.html", "privacy.html"],
    ["/terms/", "terms/index.html"],
  ];
  const urls = pages
    .map(([loc, file, fixed]) => `  <url>\n    <loc>${SITE}${loc}</loc>\n    <lastmod>${fixed || lastmodOf(file)}</lastmod>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

const posts = readPosts();
for (const p of posts) fs.writeFileSync(path.join(OUT, `${p.slug}.html`), postPage(p, posts));
fs.writeFileSync(path.join(OUT, "index.html"), indexPage(posts));
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sitemap(posts));
console.log(`가이드 ${posts.length}편 + 목록 페이지 + sitemap.xml 생성 완료`);
