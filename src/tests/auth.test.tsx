/**
 * Ohmwork's sign-in and progress sync against the real account service (worker/, in-memory SQLite):
 * login button and lesson prompt, the round trip to the account center, guest progress merge, sync,
 * refusing return codes this tab did not ask for, sign-out.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/toast"
import { setAccountBaseForTest } from "@/auth/api"
import { resetAuthForTest, setExternalNavigatorForTest } from "@/auth/store"
import { setLessonDone } from "@/curriculum/progress"
import { LessonPage } from "@/site/LessonPage"
import { Shell } from "@/site/Shell"
import { createSqliteD1 } from "../../worker/sqlite-d1.mjs"
import { handleRequest } from "../../worker/src/app"
import { pkceChallenge, randomToken } from "../../worker/src/crypto"
import type { Env } from "../../worker/src/types"

const ACCOUNT = "https://account.test"
const closers: (() => void)[] = []
/** Requests to the account service still running; teardown waits for them (see afterEach). */
let inFlight = 0

function installAccountService(opts: { patchDelayMs?: number } = {}) {
  const { db, close } = createSqliteD1(":memory:")
  closers.push(close)
  const env: Env = { DB: db, APPS: { ohmwork: { name: "Ohmwork", origins: [window.location.origin] } } }

  // paths listed here fail like a dropped connection; PATCH can be slowed down so requests would overlap
  const offline = new Set<string>()
  const patches = { inFlight: 0, maxInFlight: 0 }
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    inFlight++
    try {
      const req = new Request(input, init)
      // what the browser adds to a cross-origin fetch
      req.headers.set("Origin", window.location.origin)
      if (offline.has(new URL(req.url).pathname)) throw new TypeError("Failed to fetch")
      if (req.method !== "PATCH") return await handleRequest(req, env)
      patches.inFlight++
      patches.maxInFlight = Math.max(patches.maxInFlight, patches.inFlight)
      try {
        if (opts.patchDelayMs) await new Promise((r) => setTimeout(r, opts.patchDelayMs))
        return await handleRequest(req, env)
      } finally {
        patches.inFlight--
      }
    } finally {
      inFlight--
    }
  })
  vi.stubGlobal("fetch", fetchMock)
  setAccountBaseForTest(ACCOUNT)

  // full-page navigations to the account center are captured instead of performed
  const navigations: string[] = []
  setExternalNavigatorForTest((url) => navigations.push(url))

  /** What the visitor does on the account center page for this sign-in request; returns where it sends them. */
  const accountCenter = async (authorizeUrl: string, form: Record<string, string>) => {
    const q = new URL(authorizeUrl).searchParams
    const fields = Object.fromEntries(
      ["app", "redirect_uri", "state", "code_challenge", "code_challenge_method"].map((k) => [k, q.get(k) ?? ""]),
    )
    const res = await handleRequest(
      new Request(`${ACCOUNT}/authorize`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: ACCOUNT },
        body: new URLSearchParams({ ...fields, ...form }).toString(),
      }),
      env,
    )
    expect(res.status).toBe(303)
    return new URL(res.headers.get("Location")!)
  }

  /** A token for this site without going through the UI (for tests about what happens after sign-in). */
  const issueToken = async (username: string) => {
    const verifier = randomToken(32)
    const redirectUri = `${window.location.origin}/`
    const authorize = `${ACCOUNT}/authorize?${new URLSearchParams({
      app: "ohmwork",
      redirect_uri: redirectUri,
      state: randomToken(16),
      code_challenge: await pkceChallenge(verifier),
      code_challenge_method: "S256",
    })}`
    const back = await accountCenter(authorize, { action: "register", username, password: "pass123456", confirm: "pass123456" })
    const code = new URLSearchParams(back.hash.slice(1)).get("acct_code")!
    const res = await handleRequest(
      new Request(`${ACCOUNT}/v1/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: window.location.origin },
        body: JSON.stringify({ app: "ohmwork", code, code_verifier: verifier, redirect_uri: redirectUri }),
      }),
      env,
    )
    return { ...((await res.json()) as { token: string; user: unknown }), back }
  }

  const serverDone = async (username: string) => {
    const r = await db
      .prepare(
        `SELECT p.item_key FROM progress p JOIN users u ON u.id = p.user_id
         WHERE u.username_lower = ? AND p.app = 'ohmwork' ORDER BY p.item_key`,
      )
      .bind(username)
      .all<{ item_key: string }>()
    return r.results.map((x) => x.item_key)
  }

  return { db, env, offline, patches, navigations, accountCenter, issueToken, serverDone }
}

function renderApp(initialUrl = "/learn/basics/ohms-law") {
  return render(
    <TooltipProvider>
      <MemoryRouter initialEntries={[initialUrl]}>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<div>home</div>} />
            <Route path="learn/:chapterId/:lessonSlug" element={<LessonPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
      <Toaster />
    </TooltipProvider>,
  )
}

/** The browser coming back to a URL (same localStorage and sessionStorage, fresh app state). */
function loadPage(url: URL | string, route = "/learn/basics/ohms-law") {
  const u = new URL(url, window.location.origin)
  window.history.replaceState(null, "", `${u.pathname}${u.search}${u.hash}`)
  cleanup()
  resetAuthForTest()
  return renderApp(route)
}

const localDone = () => Object.keys(JSON.parse(localStorage.getItem("ohmwork:done") ?? "{}")).sort()

function signInBrowserAs(acc: { token: string; user: unknown }) {
  localStorage.setItem("ohmwork:token", acc.token)
  localStorage.setItem("ohmwork:user", JSON.stringify(acc.user))
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, "", "/")
  setAccountBaseForTest(null)
  setExternalNavigatorForTest(null)
  resetAuthForTest()
})

afterEach(async () => {
  // A test may end while a request it started is still running (e.g. /v1/me after the cached user already
  // shows). Let it finish against this test's service: torn down first, it would fail and its late result
  // would land in the next test's freshly reset store.
  await waitFor(() => expect(inFlight).toBe(0))
  await new Promise((r) => setTimeout(r, 0))
  cleanup()
  vi.unstubAllGlobals()
  setAccountBaseForTest(null)
  setExternalNavigatorForTest(null)
  resetAuthForTest()
  while (closers.length > 0) closers.pop()?.()
})

describe("optional sign-in & cloud sync", () => {
  it("stays completely hidden when the account service is unconfigured", async () => {
    renderApp("/learn/basics/ohms-law")
    expect(screen.queryByRole("button", { name: "ログインして進捗を同期" })).toBeNull()
    expect(screen.queryByText("すると学習の進捗を保存できます")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "レッスンを完了" }))
    expect(screen.queryByText("すると学習の進捗を保存できます")).toBeNull()
  })

  it("ends each lesson with one quiet line for guests, and nothing pops up on completion", async () => {
    const svc = installAccountService()
    renderApp("/learn/basics/ohms-law")

    // there from the start, the same before and after レッスンを完了; no dialog, nothing to dismiss
    const line = (await screen.findByText("すると学習の進捗を保存できます")).closest("p")!
    expect(line.textContent).toBe("ログインすると学習の進捗を保存できます")
    fireEvent.click(screen.getByRole("button", { name: "レッスンを完了" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.queryByRole("button", { name: "今後表示しない" })).toBeNull()
    expect(screen.getByText("すると学習の進捗を保存できます")).toBeTruthy()

    // its ログイン goes to the account center
    fireEvent.click(within(line).getByRole("button", { name: "ログイン" }))
    await waitFor(() => expect(svc.navigations).toHaveLength(1))
    expect(svc.navigations[0]).toContain(`${ACCOUNT}/authorize?`)

    // signed in, the line is gone
    signInBrowserAs(await svc.issueToken("reader"))
    loadPage("/learn/basics/ohms-law")
    await waitFor(() => expect(screen.getByRole("button", { name: "reader" })).toBeTruthy())
    expect(screen.queryByText("すると学習の進捗を保存できます")).toBeNull()
  })

  it("signs in through the account center, merges this device's guest progress, and syncs toggles", async () => {
    const svc = installAccountService()
    setLessonDone("basics/voltage-current-resistance", true)
    renderApp("/learn/basics/ohms-law")

    // the site never shows a password field: it hands over to the account center
    fireEvent.click(await screen.findByRole("button", { name: "ログインして進捗を同期" }))
    await waitFor(() => expect(svc.navigations).toHaveLength(1))
    const authorize = new URL(svc.navigations[0])
    expect(`${authorize.origin}${authorize.pathname}`).toBe(`${ACCOUNT}/authorize`)
    expect(authorize.searchParams.get("app")).toBe("ohmwork")
    expect(authorize.searchParams.get("redirect_uri")).toBe(`${window.location.origin}/`)
    expect(authorize.searchParams.get("code_challenge_method")).toBe("S256")
    expect(document.querySelector('input[type="password"]')).toBeNull()

    const back = await svc.accountCenter(svc.navigations[0], {
      action: "register",
      username: "alice_ee",
      password: "pass123456",
      confirm: "pass123456",
    })
    loadPage(back)

    await waitFor(() => expect(screen.getByRole("button", { name: "alice_ee" })).toBeTruthy())
    expect(window.location.hash).toBe("")
    await waitFor(async () => expect(await svc.serverDone("alice_ee")).toEqual(["basics/voltage-current-resistance"]))

    fireEvent.click(screen.getByRole("button", { name: "レッスンを完了" }))
    await waitFor(async () => expect(await svc.serverDone("alice_ee")).toContain("basics/ohms-law"))
    fireEvent.click(screen.getByRole("button", { name: "未学習に戻す" }))
    await waitFor(async () => expect(await svc.serverDone("alice_ee")).not.toContain("basics/ohms-law"))
  })

  it("drops a return code this tab did not ask for, so nobody can sign this browser into their account", async () => {
    const svc = installAccountService()
    // someone else's valid code, e.g. sent in a link
    const { back } = await svc.issueToken("attacker")
    const exchanges = () => vi.mocked(fetch).mock.calls.filter(([u]) => String(u).endsWith("/v1/token")).length

    loadPage(back)
    await screen.findByText("このログインリンクは無効です。もう一度ログインしてください")
    expect(window.location.hash).toBe("")
    expect(screen.getByRole("button", { name: "ログインして進捗を同期" })).toBeTruthy()
    expect(exchanges()).toBe(0)

    // same with a sign-in pending in this tab but a different state
    fireEvent.click(screen.getByRole("button", { name: "ログインして進捗を同期" }))
    await waitFor(() => expect(svc.navigations).toHaveLength(1))
    loadPage(back)
    await waitFor(() => expect(screen.getAllByText("このログインリンクは無効です。もう一度ログインしてください").length).toBeGreaterThan(0))
    // refused in the browser, before the server's PKCE check would also refuse it
    expect(exchanges()).toBe(0)
    expect(localStorage.getItem("ohmwork:token")).toBeNull()
  })

  it("keeps guest progress when the first merge fails, and uploads it on the next load", async () => {
    const svc = installAccountService()
    setLessonDone("basics/voltage-current-resistance", true)
    setLessonDone("basics/power-energy", true)
    renderApp("/learn/basics/ohms-law")

    fireEvent.click(await screen.findByRole("button", { name: "ログインして進捗を同期" }))
    await waitFor(() => expect(svc.navigations).toHaveLength(1))
    const back = await svc.accountCenter(svc.navigations[0], {
      action: "register",
      username: "flaky_net",
      password: "pass123456",
      confirm: "pass123456",
    })

    // back from the account center, the connection drops before the local progress is merged
    svc.offline.add("/v1/progress/merge")
    loadPage(back)
    await waitFor(() => expect(screen.getByRole("button", { name: /flaky_net/ })).toBeTruthy())
    await screen.findByText("ログイン済み。ローカルの進捗は後で自動アップロードされます")
    expect(await svc.serverDone("flaky_net")).toEqual([])
    expect(localDone()).toEqual(["basics/power-energy", "basics/voltage-current-resistance"])

    // next visit, connection back: the queued lessons go up instead of being overwritten by the empty server copy
    svc.offline.clear()
    loadPage("/learn/basics/ohms-law")
    await waitFor(async () =>
      expect(await svc.serverDone("flaky_net")).toEqual(["basics/power-energy", "basics/voltage-current-resistance"]),
    )
    expect(localDone()).toEqual(["basics/power-energy", "basics/voltage-current-resistance"])
    expect(localStorage.getItem("ohmwork:progress-pending")).toBeNull()
  })

  it("sends one progress update at a time and ends with the server matching the last click", async () => {
    const svc = installAccountService({ patchDelayMs: 40 })
    signInBrowserAs(await svc.issueToken("fast_clicker"))
    renderApp("/learn/basics/ohms-law")
    await waitFor(() => expect(screen.getByRole("button", { name: "fast_clicker" })).toBeTruthy())

    // done, undone, done, undone, done: each click lands while the previous update is still on the wire
    for (let i = 0; i < 5; i++) {
      act(() => setLessonDone("basics/ohms-law", i % 2 === 0))
      await new Promise((r) => setTimeout(r, 15))
    }
    await waitFor(() => expect(localStorage.getItem("ohmwork:progress-pending")).toBeNull(), { timeout: 2000 })
    expect(svc.patches.maxInFlight).toBe(1)
    expect(await svc.serverDone("fast_clicker")).toEqual(["basics/ohms-law"])
    expect(localDone()).toEqual(["basics/ohms-law"])
  })

  it("signs out here and passes through the account center to sign out there too", async () => {
    const svc = installAccountService()
    const acc = await svc.issueToken("leaving")
    signInBrowserAs(acc)
    renderApp("/learn/basics/ohms-law")

    fireEvent.click(await screen.findByRole("button", { name: "leaving" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByRole("link", { name: /アカウントセンター/ }).getAttribute("href")).toBe(`${ACCOUNT}/`)
    fireEvent.click(within(dialog).getByRole("button", { name: "ログアウト" }))

    await waitFor(() => expect(svc.navigations).toHaveLength(1))
    const out = new URL(svc.navigations[0])
    expect(`${out.origin}${out.pathname}`).toBe(`${ACCOUNT}/logout`)
    expect(out.searchParams.get("app")).toBe("ohmwork")
    expect(out.searchParams.get("return_to")).toBe(window.location.href)
    expect(localStorage.getItem("ohmwork:token")).toBeNull()
    // the site token is revoked on the server
    const me = await handleRequest(new Request(`${ACCOUNT}/v1/me`, { headers: { Authorization: `Bearer ${acc.token}` } }), svc.env)
    expect(me.status).toBe(401)
  })

  it("leaves normal section anchors alone", async () => {
    installAccountService()
    window.history.replaceState(null, "", "/#section-ohm")
    renderApp("/")
    await waitFor(() => expect(screen.getByRole("button", { name: "ログインして進捗を同期" })).toBeTruthy())
    expect(window.location.hash).toBe("#section-ohm")
  })
})
