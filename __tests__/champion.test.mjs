// Champion card rules. Loads lib/display/champion.ts directly — it has only
// type imports, and Node 22.18+ strips TypeScript types on its own.
// Run with: node __tests__/champion.test.mjs
process.env.TZ = "Asia/Kolkata"; // the 6am cut-off is local time, as on the TV

const {
  CHAMPION_TEMPLATES, championContext, championCards, fillTokens, seasonLeader,
  leaderCard, nightEndsAt, slotsDue, pickScheduled, pickOnDemand, firstBuyInOf,
} = await import("../lib/display/champion.ts");

let pass = 0, fail = 0;
function check(label, actual, expected) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { console.log(`  PASS  ${label}`); pass++; }
  else { console.log(`  FAIL  ${label}\n        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`); fail++; }
}

const M = 60 * 1000, H = 60 * M;
const row = (playerId, name, total, extra = {}) => ({
  playerId, name, displayName: name, photoUrl: null, characterUrl: null, totalProfitLoss: total, ...extra,
});
const dinesh = row("d", "Dinesh Reddy", 9000, { characterUrl: "https://x/dinesh.png" });
const hari = row("h", "Hari Prasad", 4000);
const ram = row("r", "Ram Kumar", -2000);

const winterStart = new Date("2026-12-01T00:00:00+05:30").getTime();
function derived({ championId = "d", standings = [hari, ram] } = {}) {
  return {
    lastSeason: { label: "Autumn 2026", championId, standings: [dinesh, hari, ram] },
    season: { word: "Winter", startsAt: winterStart, standings },
  };
}
const ctx = championContext(derived());

console.log("\nContext and copy");
check("champion found", ctx.champion.name, "Dinesh Reddy");
check("tokens", [ctx.tokens.season, ctx.tokens.title, ctx.tokens.current], ["Autumn 2026", "Autumn 2026 Champion", "Winter 2026"]);
check("no champion id -> no cards", championContext(derived({ championId: null })), null);
check("champion missing from standings -> no cards", championContext(derived({ championId: "zz" })), null);
check("nine cards", CHAMPION_TEMPLATES.length, 9);
check("ate-free card removed", CHAMPION_TEMPLATES.some((t) => /ate free/i.test(t.headline)), false);
const cards = championCards(ctx);
check("every token filled", cards.every((c) => !/[{}]/.test(c.eyebrow + c.title + c.subtitle)), true);
check("card 1 sub", cards[0].subtitle, "Dinesh Reddy · Autumn 2026 Champion");
check("pronouns", cards.find((c) => c.id === "champion-strategy").title, "He doesn’t fold. He graciously declines.");
check("etiquette sub is plain", cards.find((c) => c.id === "champion-etiquette").plainSubtitle, true);
check("art carried", cards[0].artUrl, "https://x/dinesh.png");
check("unknown token left alone", fillTokens("{nope}", {}), "{nope}");

console.log("\nLeader");
check("clear leader", seasonLeader([hari, ram]).name, "Hari Prasad");
check("unsorted input", seasonLeader([ram, hari]).name, "Hari Prasad");
check("top at 0 -> none", seasonLeader([row("a", "A", 0), ram]), null);
check("top negative -> none", seasonLeader([ram]), null);
check("tie -> none", seasonLeader([row("a", "A", 3000), row("b", "B", 3000)]), null);
check("empty -> none", seasonLeader([]), null);
const lc = leaderCard(derived(), ctx);
check("leader card", [lc.eyebrow, lc.title, lc.subtitle], ["Live from the Winter 2026 season", "Hari Prasad leads the race.", "The champion has noticed."]);
const again = leaderCard(derived({ standings: [dinesh, hari] }), ctx);
check("champion leads again", [again.title, again.subtitle], ["Dinesh Reddy leads the race. Again.", "Some people just don’t share."]);
check("no leader -> no leader card", leaderCard(derived({ standings: [ram] }), ctx), null);

console.log("\nSchedule");
const at = (s) => new Date(`${s}+05:30`).getTime();
check("night ends next 6am", nightEndsAt(at("2026-12-12T20:00:00")), at("2026-12-13T06:00:00"));
check("after-midnight start ends same morning", nightEndsAt(at("2026-12-13T01:00:00")), at("2026-12-13T06:00:00"));
check("6am start ends the next morning", nightEndsAt(at("2026-12-13T06:00:00")), at("2026-12-14T06:00:00"));
const start = at("2026-12-12T20:00:00");
check("nothing before 90 min", slotsDue(start, start + 89 * M), 0);
check("first slot at 90 min", slotsDue(start, start + 90 * M), 1);
check("second at 3h", slotsDue(start, start + 3 * H), 2);
check("8pm start: last slot 5am, six slots", slotsDue(start, at("2026-12-13T05:59:00")), 6);
check("nothing more after 6am", slotsDue(start, at("2026-12-13T09:00:00")), 6);
check("slot landing exactly at 6am doesn't count", slotsDue(at("2026-12-12T21:00:00"), at("2026-12-13T08:00:00")), 5);
check("6pm start never runs out of cards (7 slots, 9 cards)", slotsDue(at("2026-12-12T18:00:00"), at("2026-12-13T07:00:00")) <= 9, true);
check("first buy-in found", firstBuyInOf({ rows: [{ buyIns: [{ at: 5 }] }, { buyIns: [] }, { buyIns: [{ at: 3 }, { at: 9 }] }] }), 3);
check("no buy-ins -> null", firstBuyInOf({ rows: [{ buyIns: [] }] }), null);

console.log("\nPicking");
const d = derived();
check("slot 2 is the leader card", pickScheduled(2, new Set(), ctx, d).id, "champion-leader");
check("slot 2 without a leader is a regular card", pickScheduled(2, new Set(), ctx, derived({ standings: [ram] })).id === "champion-leader", false);
check("slot 1 is never the leader card", pickScheduled(1, new Set(), ctx, d).id === "champion-leader", false);
// a whole night: nine slots' worth, no repeats
const used = new Set();
const seen = [];
for (let slot = 1; slot <= 10; slot++) {
  const c = pickScheduled(slot, used, ctx, d);
  if (!c) break;
  used.add(c.id); seen.push(c.id);
}
check("ten slots: nine regular + leader, no repeats", [seen.length, new Set(seen).size], [10, 10]);
check("then nothing left", pickScheduled(11, used, ctx, d), null);
check("random order uses the random source", pickScheduled(1, new Set(), ctx, d, () => 0.999).id, "champion-history");
check("C prefers unused", pickOnDemand(new Set(cards.slice(1).map((c) => c.id)), ctx).id, "champion-royalty");
check("C with all used still shows one", typeof pickOnDemand(new Set(cards.map((c) => c.id)), ctx).id, "string");
check("C never shows the leader card", Array.from({ length: 50 }, () => pickOnDemand(new Set(), ctx).id).includes("champion-leader"), false);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
