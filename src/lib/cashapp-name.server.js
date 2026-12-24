// Server-only: read a cashtag's public display name from cash.app.
// The direct page and a US-based relay are asked at the same time, because
// cash.app refuses some servers' regions or addresses from one request to the next.
const TAG = /^[a-z0-9]{3,20}$/;
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const CACHE = new Map();
const CACHE_MAX = 300;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function initials(name) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
}

// "found" when the profile page came back, "missing" when cash.app says the tag
// doesn't exist, "error" when this machine could not read the page at all.
async function grab(url, extraHeaders) {
  let res;
  try {
    res = await fetch(url, {
      headers: {
        "user-agent": UA,
        accept: "text/html,application/xhtml+xml",
        "accept-language": "en-US,en;q=0.9",
        ...extraHeaders,
      },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return { state: "error" };
  }
  if (res.status === 404) return { state: "missing" };
  if (!res.ok) return { state: "error" };

  const html = await res.text();
  const match = html.match(/"display_name"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (!match) return { state: "error" };

  let name = match[1];
  try {
    name = JSON.parse(`"${name}"`);
  } catch {
    /* keep the raw value */
  }
  if (!name.trim()) return { state: "error" };

  return {
    state: "found",
    result: {
      found: true,
      name: name.trim(),
      initial: initials(name),
      verified: /"is_verified_account"\s*:\s*true/.test(html),
    },
  };
}

// Both sources at once: whichever answers first with a profile wins.
async function attempt(tag) {
  const path = `https://cash.app/$${tag}`;
  const [direct, relayed] = await Promise.all([
    grab(path, {}),
    grab(`https://r.jina.ai/${path}`, { "x-return-format": "html" }),
  ]);
  for (const out of [direct, relayed]) if (out.state === "found") return out.result;
  for (const out of [direct, relayed]) if (out.state === "missing") return { found: false };
  return null;
}

export async function lookupCashAppName(raw) {
  const tag = String(raw || "").replace(/^\$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!TAG.test(tag)) return { found: false };

  const cached = CACHE.get(tag);
  if (cached) return cached;

  const started = Date.now();
  for (let i = 0; i < 3; i++) {
    const result = await attempt(tag);
    if (result) {
      if (result.found) {
        if (CACHE.size >= CACHE_MAX) CACHE.clear();
        CACHE.set(tag, result);
      }
      return result;
    }
    if (Date.now() - started > 12000) break;
    await sleep(200);
  }

  return { unavailable: true };
}