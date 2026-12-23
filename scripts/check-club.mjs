import { localDatabase } from "./local-db.mjs";
import assert from "node:assert/strict";
const db = await localDatabase();
const run = (sql) => db.exec(sql);
const row = async (sql, ...params) => (await db.query(sql, params)).rows[0];
await run(`
set role authenticated; set app.admin='yes';
insert into club_content(kind,title,publish_at) values ('page','Published',now()),('page','Scheduled',now()+interval '1 day');
insert into club_editors select '00000000-0000-4000-8000-000000000001';
set app.admin='no'; set app.uid='00000000-0000-4000-8000-000000000001';`);
await run("insert into club_content(kind,title) values ('page','Draft')");
assert.equal((await row("select title from club_content")).title, "Draft");
await assert.rejects(run("update club_content set publish_at=now()"));
await run("set role anon");
await assert.rejects(run("select * from club_content"));
assert.equal((await row("select count(*) from published_content()")).count, 1);
for (const fn of ["request_place", "register_for_event"]) {
  const { result } = await row(`select ${fn}(gen_random_uuid(),'Klijent','test@example.invalid') as result`);
  assert.equal(fn === "request_place" ? result.state : result, "closed");
}
await run("set role authenticated;set app.admin='yes'");
assert.equal((await row("select count(*) from club_history")).count, 4);
const trailCount = async () => (await row("select count(*) from published_content() where kind='trail'")).count;
await run(`insert into club_content(kind,title,details) values ('trail','Planina',
  '{"track":[[[44,16,null],[44.1,16,null]]]}')`);
assert.equal(await trailCount(), 0);
await run("update club_content set publish_at=now()+interval '1 day' where kind='trail'");
assert.equal(await trailCount(), 0);
await run("update club_content set publish_at=now() where kind='trail'");
assert.equal(await trailCount(), 1);
await run("update club_content set publish_at=null where kind='trail'");
assert.equal(await trailCount(), 0);
const event = await row(
  "insert into events(title,location,status,capacity,starts_local) values ('Test','Test','published',1,now()+interval '3 days') returning id",
);
await run("set role anon;set app.admin='no'");
const request = async (email) =>
  (await row("select request_place($1,'Klijent',$2) as result", event.id, email)).result;
const a = await request("a@example.invalid"),
  b = await request("A@example.invalid");
assert.notEqual(a.receipt, b.receipt);
await run(
  "set role authenticated;set app.admin='yes'; update event_registrations set status='approved';set role anon;set app.admin='no'",
);
assert.equal((await request("c@example.invalid")).state, "waitlisted");
const cancel = async (code) => (await row("select cancel_place($1,$2) as removed", event.id, code)).removed;
assert.equal(await cancel(b.receipt), false);
assert.equal(await cancel(a.receipt), true);
assert.equal(await cancel(a.receipt), false);
assert.equal((await row("select approved_count from events")).approved_count, 0);
const result = await row(
  "select follow_event($1,$2,$3,$4) as token",
  event.id,
  "https://example.invalid/push/123",
  "a".repeat(87),
  "b".repeat(22),
);
await assert.rejects(run("select * from event_subscriptions"));
await row("select unfollow_event($1)", result.token);
await run("reset role");
assert.equal((await row("select count(*) from event_subscriptions")).count, 0);
await db.close();
console.log("Passed publication, roles, audit, duplicate, waitlist, cancellation and push storage checks");
