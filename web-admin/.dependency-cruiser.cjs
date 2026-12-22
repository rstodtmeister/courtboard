const schema = "^\\.\\./supabase/functions/_shared/score-session\\.ts$";
const adapter = "^src/scoreSession\\.ts$";
const backend = "^\\.\\./supabase/";
const domain = "^src/(scoreLogic|scorePatch|scoreEntryHelpers)\\.ts$";

module.exports = {
  forbidden: [
    { name: "no-cycle", severity: "error", from: {}, to: { circular: true } },
    {
      name: "resolve-imports",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "no-backend-import",
      severity: "error",
      from: { pathNot: adapter },
      to: { path: backend },
    },
    {
      name: "schema-only",
      severity: "error",
      from: { path: adapter },
      to: { path: backend, pathNot: schema },
    },
    {
      name: "pure-score",
      severity: "error",
      from: { path: domain },
      to: {
        path: [
          "(^|/)node_modules/(react(-dom)?|@supabase)/",
          "^src/(dataApi[^/]*|supabase)\\.tsx?$",
        ],
        reachable: true,
      },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
  },
};
