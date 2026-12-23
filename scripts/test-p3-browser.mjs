// Built Cloud preview, synthetic Supabase responses only. Actual RLS is tested separately.
import assert from "node:assert/strict";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ||
    "../.local-tools/browser/node_modules/playwright/index.mjs"
);
const base = new URL(process.env.P3_PREVIEW_URL || "http://127.0.0.1:4183/");
assert.equal(base.hostname, "127.0.0.1");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
});
const tournamentId = "11111111-1111-4111-8111-111111111111";
const gameId = "22222222-2222-4222-8222-222222222222";
const option = {
  name: "P3 Turnier T",
  hvv_turnier_id: "1",
  hvv_veranstaltung_id: "2",
  detail_url: "https://portal.invalid/1",
};
const previous = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "Z – T-alt",
  courts: ["9"],
  court_streams: { 9: "https://stream.invalid/field-nine" },
  hvv_edit_url: "https://portal.invalid/old",
};
const errors = [];
let tournament,
  game,
  assigned = false,
  denials = 0,
  expiredWrites = 0,
  reads = 0,
  patches = 0,
  expiredReads = 0;
async function open(role, token = "expired-p3") {
  const context = await browser.newContext({ serviceWorkers: "block" });
  if (role)
    await context.addInitScript((role) => {
      localStorage.setItem(
        "sb-example-auth-token",
        JSON.stringify({
          access_token: "mock-" + role,
          refresh_token: "mock",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id: role, email: role + "@example.invalid" },
        }),
      );
    }, role);
  await context.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === base.origin) return route.continue();
    if (url.origin !== "https://example.supabase.co") {
      errors.push("Unexpected external origin");
      return route.abort();
    }
    const method = req.method();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    };
    const reply = (json, status = 200) =>
      route.fulfill({ json, status, headers });
    if (method === "OPTIONS") return reply({});
    const path = url.pathname;
    if (
      path === "/functions/v1/submit-score" &&
      !role &&
      token === "expires-during-use"
    ) {
      if (method === "GET" && url.searchParams.get("token") === token)
        return reply({
          // Changing the referee must enqueue a real write, not a local no-op.
          games: [{ ...game, referee: "P3 Ref", score_revision: 0 }],
          allTeams: [],
          link: { game_id: game.id, court: null, expires_at: null },
        });
      if (
        method === "POST" &&
        req.postDataJSON().token === token &&
        req.postDataJSON().gameId === game.id
      ) {
        expiredWrites++;
        return reply({ error: "Token expired" }, 410);
      }
    }
    if (
      path === "/functions/v1/submit-score" &&
      !role &&
      method === "GET" &&
      url.searchParams.get("token") === "expired-p3"
    ) {
      expiredReads++;
      return reply({ error: "Token expired" }, 410);
    }
    if (!role || req.headers().authorization !== "Bearer mock-" + role) {
      errors.push("Unexpected anonymous request " + method + " " + path);
      return reply({ message: "Denied" }, 403);
    }
    if (
      [
        "/rest/v1/rpc/claim_admin_session",
        "/rest/v1/rpc/get_admin_session_status",
      ].includes(path)
    )
      return reply(role);
    const owner = role === "superadmin";
    const accessible = owner || assigned;
    if (owner && path === "/functions/v1/manage-admins" && method === "GET")
      return reply({ admins: [] });
    if (
      owner &&
      path === "/functions/v1/list-hvv-tournaments" &&
      method === "POST"
    )
      return reply({ tournaments: [option] });
    if (path === "/rest/v1/tournaments") {
      if (
        owner &&
        method === "DELETE" &&
        url.searchParams.get("id") === "eq." + tournamentId
      )
        return reply([]);
      if (method === "GET") {
        if (!url.searchParams.has("id"))
          return reply(
            owner
              ? [tournament, previous].filter(Boolean)
              : assigned
                ? [tournament]
                : [],
          );
        if (owner && url.searchParams.get("id") === "eq." + previous.id)
          return reply(previous);
        if (accessible && url.searchParams.get("id") === "eq." + tournamentId)
          return reply(tournament);
      }
      if (owner && method === "POST" && !tournament) {
        tournament = { ...req.postDataJSON(), id: tournamentId };
        return reply(tournament, 201);
      }
    }
    if (
      owner &&
      method === "POST" &&
      path === "/functions/v1/sync-games" &&
      req.postDataJSON().tournamentId === tournamentId &&
      tournament &&
      !game
    ) {
      game = {
        id: gameId,
        tournament_id: tournament.id,
        number: "1",
        court: "",
        team_a: "Alpha",
        team_b: "Beta",
        game_rating: "Normal",
        completed: false,
        point_history: "[]",
      };
      return reply({ imported: 1, message: "P3 importiert" });
    }
    if (
      owner &&
      method === "GET" &&
      url.searchParams.get("tournament_id") === "eq." + previous.id &&
      [
        "/rest/v1/games",
        "/rest/v1/score_court_locks",
        "/rest/v1/score_entry_links",
      ].includes(path)
    )
      return reply([]);
    if (
      accessible &&
      method === "GET" &&
      url.searchParams.get("tournament_id") === "eq." + tournamentId
    ) {
      if (path === "/rest/v1/games") {
        if (game && url.searchParams.get("select").includes("team_a")) reads++;
        return reply(game ? [game] : []);
      }
      if (
        ["/rest/v1/score_court_locks", "/rest/v1/score_entry_links"].includes(
          path,
        )
      )
        return reply([]);
    }
    if (
      method === "PATCH" &&
      path === "/rest/v1/games" &&
      url.searchParams.get("id") === "eq." + gameId
    ) {
      if (!accessible) {
        denials++;
        return reply({ message: "P3 Zugriff verweigert" }, 403);
      }
      patches++;
      Object.assign(game, req.postDataJSON());
      return reply(game);
    }
    errors.push("Unexpected " + method + " " + path);
    return reply({ message: "Denied" }, 403);
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(role ? base.href : new URL("?token=" + token, base).href);
  return page;
}

try {
  const owner = await open("superadmin");
  const button = (page, name) =>
    page.getByRole("button", { name, exact: true });
  await owner
    .locator(".tournament-summary strong", { hasText: previous.name })
    .waitFor();
  assert.equal(
    await owner.locator(".tournament-select").inputValue(),
    previous.id,
  );
  await button(owner, "Turnier").click();
  owner.once("dialog", (dialog) => dialog.accept("https://portal.invalid/"));
  await button(owner, "HVV Turnier importieren").click();
  await owner.getByLabel("HVV-Benutzer").fill("synthetic");
  await owner.getByLabel("HVV-Passwort").fill("synthetic");
  await button(owner, "Fortfahren").click();
  await button(owner, "Importieren").click();
  const court = owner.getByRole("combobox", { name: "Court fuer Spiel 1" });
  await court.waitFor();
  assert.deepEqual(
    { courts: tournament.courts, streams: tournament.court_streams },
    { courts: [], streams: {} },
  );
  await court.selectOption("1");
  await owner.getByText("Spiel 1 gespeichert.", { exact: true }).waitFor();
  assert.equal(patches, 1);
  assert.equal(game.court, "1");
  assert.equal(game.tournament_id, tournament.id);
  assert.equal(tournament.name, option.name);
  const before = reads;
  await owner.reload();
  await court.waitFor();
  assert.ok(reads > before);
  assert.equal(await court.inputValue(), "1");
  assert.deepEqual(await owner.locator("tr .team-summary").allTextContents(), [
    "Alpha",
    "Beta",
  ]);
  assert.equal(
    await owner.locator(".tournament-select").inputValue(),
    tournamentId,
  );
  await button(owner, "Turnier").click();
  await button(
    owner.locator(".tournament-list-row.selected"),
    "Erweitert anzeigen",
  ).click();
  owner.once("dialog", (dialog) => dialog.accept());
  await button(owner, "Turnier loeschen").click();
  await owner.getByText(/keine Berechtigung zum Löschen/).waitFor();
  assert.equal(
    await owner.locator(".tournament-select").inputValue(),
    tournamentId,
  );
  await owner.context().close();
  console.log("A1 import, assignment and reload passed");
  const saved = structuredClone({ tournament, game });
  assigned = true;
  const other = await open("admin");
  const staleCourt = other.getByRole("combobox", {
    name: "Court fuer Spiel 1",
  });
  await staleCourt.waitFor();
  assert.equal(await staleCourt.inputValue(), "1");
  assigned = false;
  await staleCourt.selectOption("");
  await other.getByText("P3 Zugriff verweigert", { exact: true }).waitFor();
  assert.equal(denials, 1);
  assert.equal(await staleCourt.inputValue(), "1");
  assert.deepEqual({ tournament, game }, saved);
  await other.reload();
  await other.locator(".admin-tab-panel").waitFor();
  assert.equal(await other.getByText("Alpha", { exact: true }).count(), 0);
  assert.equal(await other.locator(".court-select").count(), 0);
  await button(other, "Turnier").click();
  await other.getByText("Keine Turniere vorhanden.").waitFor();
  assert.equal(await button(other, "HVV Turnier importieren").count(), 0);
  assert.equal(await other.getByText(option.name).count(), 0);
  await other.context().close();
  assert.deepEqual(errors, []);
  console.log("A1 unassigned admin has no tournament or game controls");
  const expired = await open(null);
  const error = expired.locator(".error");
  await error.waitFor();
  assert.ok(expiredReads > 0);
  assert.equal(
    await expired.locator(".team-point-button,.score-form").count(),
    0,
  );
  assert.deepEqual({ tournament, game }, saved);
  assert.deepEqual(errors, []);
  const message = await error.textContent();
  assert.match(message, /abgelaufen/i);
  assert.match(message, /Turnierleitung/i);
  console.log("A6 HTTP 410 blocks input and explains renewal");
  await expired.context().close();
  const interrupted = await open(null, "expires-during-use");
  await interrupted.getByLabel("Schiedsgericht").selectOption("__no_referee__");
  await button(interrupted, "Ergebnis eintragen").click();
  await interrupted
    .locator(".score-form[inert]")
    .waitFor({ state: "attached" });
  await interrupted
    .locator(".score-sync-notice")
    .filter({ hasText: /abgelaufen.*Turnierleitung/i })
    .waitFor();
  await interrupted.reload();
  await interrupted
    .locator(".error")
    .filter({ hasText: /abgelaufen.*Turnierleitung/i })
    .waitFor();
  assert.equal(await interrupted.locator(".score-form").count(), 0);
  assert.equal(expiredWrites, 1);
  assert.deepEqual({ tournament, game }, saved);
  assert.deepEqual(errors, []);
  console.log("A6 HTTP 410 during entry blocks editing even after reload");
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
