import { memo } from "react";
import { createPortal } from "react-dom";
import { formatActivityDate } from "@/hooks/useActivities";
import type { ClubEvent, Registration } from "@/lib/events";
import "./attendance.css";

type Props = {
  event: ClubEvent;
  approved: Pick<Registration, "id" | "name">[];
};

export const AttendanceSheet = memo(function AttendanceSheet({ event, approved }: Props) {
  // Print outside the scrollable dialog so long lists can span multiple pages.
  const participants = [...approved].sort((a, b) => a.name.localeCompare(b.name, "bs"));
  return createPortal(
    <section className="attendance-sheet hidden break-words text-black print:block" aria-label="Spisak učesnika">
      {participants.length ? <>
        <p className="text-sm">PED Ognjište · Bosansko Grahovo</p>
        <h1 className="my-2 text-2xl font-bold">{event.title}</h1>
        <p>{formatActivityDate(event.starts_at)} u {event.starts_local.slice(11, 16)} · {event.location}</p>
        <table className="mt-4 w-full table-fixed text-left">
          <caption className="pb-2 text-left font-semibold">Odobreni učesnici ({participants.length})</caption>
          <thead>
            <tr>
              <th scope="col" className="w-16">Br.</th>
              <th scope="col">Ime i prezime</th>
              <th scope="col" className="w-32">Prisustvo</th>
            </tr>
          </thead>
          <tbody>
            {participants.map(({ id, name }, index) => (
              <tr key={id}><td>{index + 1}.</td><td translate="no">{name}</td><td /></tr>
            ))}
          </tbody>
        </table>
      </> : <p>Spisak odobrenih učesnika trenutno nije dostupan za štampu.</p>}
    </section>,
    document.body,
  );
});
