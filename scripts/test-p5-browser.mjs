// A5. Shared synthetic fixture across isolated referee, admin and spectator profiles.
// Real submission validator. Synthetic HTTP, optional native PostgreSQL persistence.
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { validateScoreSubmission } from "../supabase/functions/_shared/score-validation.ts";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const base = new URL(process.env.SCORE_PREVIEW_URL || "http://127.0.0.1:4173/");
assert.equal(base.hostname, "127.0.0.1");
const tournament = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "P5 Turnier",
  courts: ["1"],
  court_streams: {},
};
const session = {
  version: 1,
  workflowStep: "live",
  serverSetupStep: "serve-team",
  activeSet: 2,
  servingTeam: "A",
  firstServerTeamA: "Alpha",
  firstServerTeamB: "Beta",
  captainTeamA: "Alpha",
  captainTeamB: "Beta",
  sideChangeInterval: 7,
  leftTeam: "A",
  setScore: { A: 21, B: 19 },
  serverIndex: { A: 0, B: 0 },
  serveCounts: { A: 4, B: 3 },
  correctionMode: false,
  sideChangeAck: 35,
  timeoutScore: { A: null, B: null },
  activeTimeoutTeam: null,
  timeoutEndsAt: null,
  finalEditing: false,
  undo: [],
};
const game = {
  id: "22222222-2222-4222-8222-222222222222",
  tournament_id: tournament.id,
  number: "1",
  court: "1",
  team_a: "Alpha / Alice",
  team_b: "Beta / Bob",
  referee: "Ref / Ref2",
  game_rating: "Normal",
  set1_team_a: "21",
  set1_team_b: "17",
  set2_team_a: "21",
  set2_team_b: "19",
  set3_team_a: "",
  set3_team_b: "",
  match_started_at: "2026-01-01T10:00:00Z",
  completed: false,
  point_history: "[]",
  score_entry_state: JSON.stringify(session),
  score_revision: 8,
};
export async function testResult(prepare) {
  const store = prepare && (await prepare(tournament, game));
  const errors = [];
  let completions = 0;
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  });
  const next = {
    id: "33333333-3333-4333-8333-333333333333",
    tournament_id: tournament.id,
    number: "2",
    court: "1",
    team_a: "Gamma",
    team_b: "Delta",
    completed: false,
    game_rating: "Normal",
    set1_team_a: "1",
    set1_team_b: "0",
    point_history: JSON.stringify([
      { set: 1, team: "A", scoreA: 1, scoreB: 0 },
    ]),
  };
  async function open(role, query = "", live = false) {
    const context = await browser.newContext({
      serviceWorkers: "block",
      viewport: { width: 1440, height: 900 },
    });
    if (role === "admin")
      await context.addInitScript(() =>
        localStorage.setItem(
          "sb-example-auth-token",
          JSON.stringify({
            access_token: "mock-admin",
            refresh_token: "mock",
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            user: { id: "admin", email: "admin@example.invalid" },
          }),
        ),
      );
    await context.route("**/*", async (route) => {
      const request = route.request(),
        url = new URL(request.url()),
        path = url.pathname,
        method = request.method();
      if (url.origin === base.origin) return route.continue();
      if (url.origin !== "https://example.supabase.co") {
        errors.push("External request");
        return route.abort();
      }
      const reply = (json, status = 200) =>
        route.fulfill({
          json,
          status,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "*",
          },
        });
      if (method === "OPTIONS") return reply({});
      const scoped =
        url.searchParams.get("tournament_id") === "eq." + tournament.id;
      if (role === "referee" && path === "/functions/v1/submit-score") {
        if (method === "GET" && url.searchParams.get("token") === "p5-test")
          return reply({
            link: { game_id: game.id, court: null, expires_at: null },
            games: [game],
            allTeams: [],
          });
        if (method === "POST") {
          const body = request.postDataJSON();
          if (body.action) return reply({ ok: true, status: null });
          if (
            body.gameId === game.id &&
            body.token === "p5-test" &&
            body.baseRevision === game.score_revision &&
            body.protocol === 2
          ) {
            try {
              const score = validateScoreSubmission(
                {
                  ...body,
                  pointHistory: JSON.stringify(body.historyDelta.append),
                },
                { team_a: "1", team_b: "2" },
              );
              if (store) {
                const ack = await store.save(body, score);
                if (ack.completed) completions++;
                return reply(ack);
              }
              for (let set = 1; set <= 3; set++)
                for (const side of ["A", "B"])
                  game["set" + set + "_team_" + side.toLowerCase()] =
                    score["set" + set + "Team" + side];
              Object.assign(game, {
                result: score.result,
                // submit_score_operation maps the winning side to a team name.
                winner_team:
                  { 1: game.team_a, 2: game.team_b }[score.winnerTeam] ?? "",
                completed: score.completed,
                score_entry_state: score.scoreEntryState,
              });
              if (score.completed) completions++;
              return reply({
                ok: true,
                operationId: body.operationId,
                completed: score.completed,
                revision: ++game.score_revision,
              });
            } catch (error) {
              errors.push(error.message);
              return reply({ error: error.message }, 400);
            }
          }
        }
      }
      if (
        role === "admin" &&
        request.headers().authorization === "Bearer mock-admin"
      ) {
        if (
          [
            "/rest/v1/rpc/claim_admin_session",
            "/rest/v1/rpc/get_admin_session_status",
          ].includes(path)
        )
          return reply("admin");
        if (method === "GET") {
          if (path === "/rest/v1/tournaments")
            return reply(
              url.searchParams.has("id") ? tournament : [tournament],
            );
          if (scoped && path === "/rest/v1/games")
            return reply([store ? await store.read("admin") : game]);
          if (
            scoped &&
            [
              "/rest/v1/score_court_locks",
              "/rest/v1/score_entry_links",
            ].includes(path)
          )
            return reply([]);
        }
      }
      if (role === "public" && method === "GET") {
        if (
          path === "/rest/v1/public_tournaments" &&
          url.searchParams.get("id") === "eq." + tournament.id
        )
          return reply(tournament);
        if (scoped && path === "/rest/v1/team_photos") return reply([]);
        if (scoped && path === "/rest/v1/public_games") {
          const select = url.searchParams.get("select") || "";
          if (
            !select ||
            /\*|score_entry_state|score_revision|score_blocked|protocol|token/.test(
              select,
            )
          )
            errors.push("Unexpected public columns");
          const result = store ? await store.read("public") : game;
          const rows = live ? [result, next] : [result];
          const ids = url.searchParams.get("id");
          return reply(
            rows
              .filter((row) => !ids || ids.includes(row.id))
              .map((row) =>
                Object.fromEntries(
                  select
                    .split(",")
                    .filter((key) => Object.hasOwn(row, key))
                    .map((key) => [key, row[key]]),
                ),
              ),
          );
        }
      }
      errors.push(role + " " + method + " " + path);
      return reply({ message: "Unexpected request" }, 403);
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(new URL(query, base).href);
    return page;
  }
  try {
    const referee = await open("referee", "?token=p5-test");
    const click = (name) =>
      referee.getByRole("button", { name, exact: true }).click();
    await click("Letzte Eingabe fortsetzen");
    await click("Satz 2 abschließen");
    await referee
      .getByRole("heading", { name: "Spiel abschließen?", exact: true })
      .waitFor();
    assert.equal(game.completed, false);
    await click("Sieger bestätigen: Alpha / Alice");
    await referee
      .getByRole("heading", { name: "Spiel abgeschlossen", exact: true })
      .waitFor();
    assert.equal(completions, 1);
    assert.equal(game.completed, true);
    assert.equal(game.result, "2:0");
    assert.equal(game.winner_team, game.team_a);
    await referee.context().close();
    const expected = "2:0 (21:17,21:19)";
    const admin = await open("admin");
    await admin.getByLabel("Nur abgeschlossene Spiele").check();
    const row = admin.getByRole("row").filter({ hasText: game.team_a });
    await row.getByText(expected, { exact: true }).waitFor();
    assert.ok((await row.innerText()).includes(game.team_b));
    await row.getByText("Sieger: " + game.team_a, { exact: true }).waitFor();
    await admin.context().close();
    console.log("A5 confirmed valid result matches administration");
    for (const [filter, live] of [
      ["", false],
      ["&court=1", false],
      ["&court=1", true],
    ]) {
      const spectator = await open(
        "public",
        "?view=courts&tournamentId=" + tournament.id + filter,
        live,
      );
      const score = spectator.locator(".display-result-score");
      await score.waitFor();
      assert.equal(await score.innerText(), expected);
      assert.equal(
        await spectator.locator(".display-winner").innerText(),
        game.team_a,
      );
      assert.equal(
        await spectator
          .locator(".team-point-button, .score-form, .admin-tab-panel")
          .count(),
        0,
      );
      assert.doesNotMatch(
        await spectator.locator("body").innerText(),
        /Spielprotokoll|Protokoll öffnen/i,
      );
      if (filter) {
        if (live) {
          await spectator
            .locator(".single-court-meta")
            .filter({ hasText: /Spiel 2.*Live/ })
            .waitFor();
          assert.deepEqual(
            await spectator
              .locator(".single-court-team strong")
              .allTextContents(),
            ["Gamma", "Delta"],
          );
        } else
          assert.equal(
            await spectator.locator(".single-court-match").count(),
            0,
          );
        for (const viewport of [
          { width: 1440, height: 900 },
          { width: 390, height: 844 },
        ]) {
          await spectator.setViewportSize(viewport);
          const box = await score.boundingBox();
          console.log("A5", viewport.width, live, box);
          assert.ok(
            box &&
              box.x >= 0 &&
              box.x + box.width <= viewport.width &&
              box.y >= 0 &&
              box.y + box.height <= viewport.height,
            "Result outside court viewport",
          );
          assert.ok(
            await score.evaluate((el) => el.scrollWidth <= el.clientWidth),
            "Result clipped",
          );
        }
      }
      await spectator.context().close();
      console.log(
        "A5 read-only result and winner visible on " +
          (filter ? "court 1" : "overview"),
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    if (errors.length) console.error(errors);
    await browser.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await testResult();
