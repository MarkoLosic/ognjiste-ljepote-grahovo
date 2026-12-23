// Isolated, ephemeral development server. Only the named operations below interact with PGlite.
import { createServer } from "vite";
import { serveGalleryFile } from "./local-gallery.mjs";
import { localDatabase } from "./local-db.mjs";

const db = await localDatabase();
await db.exec("set role authenticated; set app.admin='yes'; set app.uid='00000000-0000-4000-8000-000000000001'");
const rows = async (sql, args = []) => (await db.query(sql, args)).rows;
const one = async (sql, args) => {
  const [result] = await rows(sql, args);
  if (!result) throw Error("No matching row");
  return result;
};

async function handle(req) {
  const url = new URL(req.url, "http://127.0.0.1");
  const path = url.pathname.split("/").pop();
  const method = req.method;
  const filter = (name) => url.searchParams.get(name)?.slice(3);
  let input = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    input += chunk;
    if (input.length > 3000000) throw Error("Payload too large");
  }
  const body = input ? JSON.parse(input) : {};
  if (method === "GET") {
    if (path === "gallery_images") {
      const eventId = filter("event_id");
      return eventId
        ? rows("select * from gallery_images where event_id=$1 order by position limit 12", [eventId])
        : rows("select * from gallery_images order by created_at desc");
    }
    if (path === "village_images") return rows(`
      select v.*, case when g.id is not null then json_build_object('image_url',g.image_url) end gallery_images
      from village_images v left join gallery_images g on g.id=v.gallery_image_id`);
    if (path === "events" && url.searchParams.has("starts_at"))
      return rows("select id,title from events where status='published' and starts_at < now() order by starts_at desc");
    if (path === "club_content") return rows("select * from club_content order by position,title");
    if (path === "events")
      return rows(
        `select e.*,to_char(starts_local,'YYYY-MM-DD"T"HH24:MI:SS') starts_local,
      json_build_array(json_build_object('count',(select count(*) from event_registrations r where r.event_id=e.id and r.status='pending'))) pending
      from events e ` +
          (url.searchParams.has("status")
            ? "where status<>'draft' order by starts_at"
            : "order by starts_at desc"),
      );
    if (path === "event_registrations")
      return rows(
        "select * from event_registrations where event_id=$1 order by created_at,id limit 500 offset $2",
        [filter("event_id"), Number(url.searchParams.get("offset"))],
      );
    return [];
  }
  if (method === "POST" && path === "village_images")
    return one(`insert into village_images(village_name,gallery_image_id) values ($1,$2)
      on conflict(village_name) do update set gallery_image_id=excluded.gallery_image_id returning *`,
      [body.village_name, body.gallery_image_id]);
  if (path === "gallery_images") {
    if (method === "POST")
      return one("insert into gallery_images(title,image_url,category) values ($1,$2,$3) returning *",
        [body.title, body.image_url, body.category ?? null]);
    if (method === "PATCH")
      return one(`update gallery_images set title=$1,seo_title=$2,seo_description=$3,alt_text=$4,
        category=$5,position=$6,event_id=$7 where id=$8 returning *`,
        [body.title, body.seo_title, body.seo_description, body.alt_text, body.category,
          body.position ?? 0, body.event_id ?? null, filter("id")]);
    if (method === "DELETE")
      return one("delete from gallery_images where id=$1 returning id", [filter("id")]);
  }
  if (method === "POST" && path === "published_content") return rows("select * from published_content()");
  if (method === "POST" && path === "request_place")
    return (await one("select request_place($1,$2,$3) result", [body.p_event_id, body.p_name, body.p_email]))
      .result;
  if (method === "POST" && path === "cancel_place")
    return (await one("select cancel_place($1,$2) result", [body.p_event_id, body.p_receipt])).result;
  if (path === "club_content") {
    const params = [
      body.kind,
      body.title,
      body.body,
      JSON.stringify(body.details),
      body.position,
      body.publish_at,
    ];
    if (method === "POST")
      return one(
        "insert into club_content(kind,title,body,details,position,publish_at,id) values ($1,$2,$3,$4,$5,$6,$7) returning id",
        [...params, body.id],
      );
    if (method === "PATCH")
      return one(
        "update club_content set kind=$1,title=$2,body=$3,details=$4,position=$5,publish_at=$6 where id=$7 returning id",
        [...params, filter("id")],
      );
    if (method === "DELETE") return one("delete from club_content where id=$1 returning id", [filter("id")]);
  }
  if (path === "events") {
    const params = [
      body.title,
      body.description,
      body.starts_local,
      body.location,
      body.capacity,
      body.status,
      body.registration_open,
      body.trail_id,
    ];
    if (method === "POST")
      return one(
        "insert into events(title,description,starts_local,location,capacity,status,registration_open,trail_id) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id",
        params,
      );
    if (method === "PATCH")
      return one(
        "update events set title=$1,description=$2,starts_local=$3,location=$4,capacity=$5,status=$6,registration_open=$7,trail_id=$8 where id=$9 returning id",
        [...params, filter("id")],
      );
    if (method === "DELETE") return one("delete from events where id=$1 returning id", [filter("id")]);
  }
  if (path === "event_registrations") {
    const params = [filter("id"), filter("event_id"), filter("status")];
    if (method === "PATCH")
      return one(
        "update event_registrations set status=$4 where id=$1 and event_id=$2 and status=$3 returning id,decision_id",
        [...params, body.status],
      );
    if (method === "DELETE")
      return one(
        "delete from event_registrations where id=$1 and event_id=$2 and status=$3 returning id,decision_id",
        params,
      );
  }
  if (path === "notify-event-decision") return { state: "unconfigured" };
  throw Error("Operacija nije dostupna u lokalnom pregledu.");
}

const server = await createServer({
  mode: "lokalno",
  server: { host: "127.0.0.1", port: 5183, strictPort: true, cors: false },
  plugins: [
    {
      name: "local-preview",
      configureServer(vite) {
        vite.middlewares.use("/__preview", async (req, res) => {
          if (
            req.headers.host !== "127.0.0.1:5183" ||
            (req.headers.apikey !== "local-preview" &&
              !(req.method === "GET" && req.url.startsWith("/storage/v1/object/public/gallery/images/"))) ||
            (req.headers.origin && req.headers.origin !== "http://127.0.0.1:5183")
          ) {
            res.statusCode = 403;
            return res.end();
          }
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          try {
            if (req.url.startsWith("/storage/v1/object/")) return await serveGalleryFile(req, res);
            res.end(JSON.stringify(await handle(req)));
          } catch (error) {
            res.statusCode = 400;
            res.end(JSON.stringify({ message: error.message }));
          }
        });
      },
    },
  ],
});
await server.listen();
server.printUrls();
