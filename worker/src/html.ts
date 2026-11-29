import type { App } from "./apps.ts"

/**
 * Account center pages: plain server-rendered HTML, no script. Every value that came from a request or the
 * database goes through esc().
 */

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/** A validated sign-in request from a site (GET /authorize query or the hidden fields of its forms). */
export interface AuthorizeContext {
  app: App
  redirectUri: string
  state: string
  codeChallenge: string
}

export function authorizeQuery(ctx: AuthorizeContext, extra: Record<string, string> = {}): string {
  return new URLSearchParams({
    app: ctx.app.id,
    redirect_uri: ctx.redirectUri,
    state: ctx.state,
    code_challenge: ctx.codeChallenge,
    code_challenge_method: "S256",
    ...extra,
  }).toString()
}

const CSS = `
:root{color-scheme:light dark;--fg:#1f1f1f;--muted:#6b6b6b;--border:#e3e3e3;--bg:#fff;--sunken:#f7f7f5;--accent:#191919;--on-accent:#fff;--danger:#c4302b;--ok:#2f7d4f}
@media (prefers-color-scheme:dark){:root{--fg:#ececec;--muted:#a0a0a0;--border:#363636;--bg:#191919;--sunken:#232323;--accent:#ececec;--on-accent:#191919;--danger:#ff7a70;--ok:#6fcf97}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
main{max-width:380px;margin:10vh auto 48px;padding:0 20px}
.brand{font-size:13px;color:var(--muted);margin:0 0 20px}
h1{font-size:22px;line-height:1.3;margin:0 0 6px}
h2{font-size:15px;margin:32px 0 4px}
p{margin:0 0 16px;color:var(--muted)}
p strong{color:var(--fg)}
label{display:block;font-size:13px;font-weight:500;margin:14px 0 6px}
input{width:100%;height:40px;padding:0 10px;border:1px solid var(--border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit}
input:focus{outline:2px solid var(--accent);outline-offset:-1px}
.hint{font-size:12px;color:var(--muted);margin:4px 0 0}
button{width:100%;height:40px;margin-top:20px;border:0;border-radius:6px;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:500;cursor:pointer}
button.secondary{background:transparent;color:var(--fg);border:1px solid var(--border);margin-top:10px}
.alert{padding:10px 12px;border-radius:6px;font-size:14px;margin:0 0 12px;background:var(--sunken)}
.alert.error{color:var(--danger)}
.alert.ok{color:var(--ok)}
.links{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;margin-top:20px;font-size:13px}
a{color:var(--fg);text-underline-offset:3px}
.note{font-size:12px;color:var(--muted);margin:12px 0 0}
`

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · アカウントセンター</title>
<style>${CSS}</style>
</head>
<body><main>
<p class="brand">アカウントセンター</p>
${body}
</main></body>
</html>`
}

function alerts(opts: { error?: string; notice?: string }): string {
  return (
    (opts.error ? `<p class="alert error" role="alert">${esc(opts.error)}</p>` : "") +
    (opts.notice ? `<p class="alert ok" role="status">${esc(opts.notice)}</p>` : "")
  )
}

function hiddenFields(ctx: AuthorizeContext): string {
  const fields: Record<string, string> = {
    app: ctx.app.id,
    redirect_uri: ctx.redirectUri,
    state: ctx.state,
    code_challenge: ctx.codeChallenge,
    code_challenge_method: "S256",
  }
  return Object.entries(fields)
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`)
    .join("")
}

function backLink(ctx: AuthorizeContext): string {
  return `<a href="${esc(ctx.redirectUri)}">${esc(ctx.app.name)} へ戻る</a>`
}

export function signInPage(opts: {
  ctx?: AuthorizeContext
  mode: "login" | "register"
  error?: string
  notice?: string
  username?: string
}): string {
  const { ctx, mode } = opts
  const username = esc(opts.username ?? "")
  const register = mode === "register" && ctx
  const title = register ? "新規登録" : "ログイン"
  const lead = ctx
    ? `${register ? "新規登録" : "ログイン"}すると、<strong>${esc(ctx.app.name)}</strong> の学習の進捗がアカウントに保存され、端末を替えたりキャッシュを消したりしても失われません。`
    : "ログインすると、パスワードを変更できます。"
  const form = `<form method="post" action="${ctx ? "/authorize" : "/login"}">
${ctx ? hiddenFields(ctx) : ""}<input type="hidden" name="action" value="${register ? "register" : "login"}">
<label for="username">ユーザー名</label>
<input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="24" value="${username}">
${register ? `<p class="hint">3〜24 文字の英字・数字・アンダースコア・ハイフン</p>` : ""}
<label for="password">パスワード</label>
<input id="password" name="password" type="password" autocomplete="${register ? "new-password" : "current-password"}" required maxlength="128">
${
  register
    ? `<p class="hint">8 文字以上</p>
<label for="confirm">パスワード（確認）</label>
<input id="confirm" name="confirm" type="password" autocomplete="new-password" required maxlength="128">
<p class="note">アカウントにメールアドレスは紐づけません。パスワードを忘れると復元できないので、ブラウザやパスワードマネージャーに記憶させておくことをおすすめします。</p>`
    : ""
}
<button type="submit">${register ? "アカウントを作成" : "ログイン"}</button>
</form>`
  const links = ctx
    ? `<div class="links">${
        register
          ? `<a href="/authorize?${esc(authorizeQuery(ctx))}">アカウントをお持ちの方はログイン</a>`
          : `<a href="/authorize?${esc(authorizeQuery(ctx, { mode: "register" }))}">アカウントがない方は新規登録</a>`
      }${backLink(ctx)}</div>`
    : `<p class="note">アカウントがまだない方は、レッスンのページで「ログインして進捗を同期」を押すと登録できます。</p>`
  return layout(title, `<h1>${title}</h1>\n<p>${lead}</p>\n${alerts(opts)}${form}\n${links}`)
}

export function continuePage(ctx: AuthorizeContext, username: string): string {
  const name = esc(username)
  return layout(
    `${ctx.app.name} を続ける`,
    `<h1>${esc(ctx.app.name)} を続ける</h1>
<p>アカウントセンターにログイン中：<strong>${name}</strong></p>
<form method="post" action="/authorize">${hiddenFields(ctx)}<input type="hidden" name="action" value="continue">
<button type="submit">${name} として続ける</button></form>
<form method="post" action="/authorize">${hiddenFields(ctx)}<input type="hidden" name="action" value="switch">
<button type="submit" class="secondary">別のアカウントにする</button></form>
<div class="links">${backLink(ctx)}</div>`,
  )
}

export function homePage(opts: { username: string; error?: string; notice?: string }): string {
  return layout(
    "アカウントセンター",
    `<h1>アカウントセンター</h1>
<p>現在のアカウント：<strong>${esc(opts.username)}</strong></p>
${alerts(opts)}<h2>パスワードの変更</h2>
<form method="post" action="/password">
<input type="text" name="username" value="${esc(opts.username)}" autocomplete="username" hidden>
<label for="current">現在のパスワード</label>
<input id="current" name="current" type="password" autocomplete="current-password" required maxlength="128">
<label for="password">新しいパスワード</label>
<input id="password" name="password" type="password" autocomplete="new-password" required maxlength="128">
<p class="hint">8 文字以上</p>
<label for="confirm">新しいパスワード（確認）</label>
<input id="confirm" name="confirm" type="password" autocomplete="new-password" required maxlength="128">
<button type="submit">パスワードを更新</button>
<p class="note">更新すると、ほかの端末でのログインはすべて無効になり、再ログインが必要になります。</p>
</form>
<h2>ログアウト</h2>
<form method="post" action="/logout"><button type="submit" class="secondary">アカウントセンターからログアウト</button></form>`,
  )
}

export function errorPage(title: string, message: string): string {
  return layout(title, `<h1>${esc(title)}</h1>\n<p>${esc(message)}</p>`)
}
