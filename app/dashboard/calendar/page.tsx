"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, momentLocalizer, View } from "react-big-calendar";
import moment from "moment"; 

import Loading from "@/app/components/Loading";
import CreatePlanModal, { SchedulePayload } from "./CreatePlanModal";
 
import OverlayScrollbarsInit from "@/app/components/customscrollbar";
import { 
  BootstrapBundle, 
  CustomMin, 
  JqueryMin, 
  MomentMin, 
} from "@/app/components/JsClients";


export { toIso } from "@/engine/utils/dates";

const localizer = momentLocalizer(moment);

export type TitleTasks = {
  id: number;
  title: string;
  type?: string;
  start_date: string;
  end_date: string;
  notes?: string;
};

export interface CalendarEvent {
  id: number;
  title: string;
  type: string;
  start: Date;
  end: Date;
  notes?: string;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  meeting: { bg: "#a855f7", text: "var(--bs-body-color)" },
  interview: { bg: "#eab308", text: "var(--bs-dark)" },
  task: { bg: "#a3e635", text: "var(--bs-dark)" },
  stock: { bg: "#854d0e", text: "var(--bs-body-color)" },
  maintenance: { bg: "#ef4444", text: "var(--bs-body-color)" },
  finance: { bg: "#22c55e", text: "var(--bs-dark)" },
  customer: { bg: "#3b82f6", text: "var(--bs-body-color)" },
  marketing: { bg: "#c084fc", text: "var(--bs-dark)" },
  reminder: { bg: "#f59e0b", text: "var(--bs-dark)" },
  delivery: { bg: "#dc2626", text: "var(--bs-body-color)" },
  audit: { bg: "#ea580c", text: "var(--bs-body-color)" },
  "therapy session": { bg: "#06b6d4", text: "var(--bs-dark)" },
};

function getEventColor(typeOrTitle: string) {
  const key = typeOrTitle.toLowerCase();
  if (CATEGORY_COLORS[key]) return CATEGORY_COLORS[key];
  const matchedKey = Object.keys(CATEGORY_COLORS).find((k) => key.includes(k));
  return matchedKey ? CATEGORY_COLORS[matchedKey] : { bg: "#a3e635", text: "var(--bs-dark)" };
}

function formatSqlDate(date: Date): string {
  return moment(date).format("YYYY-MM-DD HH:mm:ss");
}

export default function PlanifiPage() {
  const [selected, setSelected] = useState<SchedulePayload | null>(null);
  const [rows, setRows] = useState<TitleTasks[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [miniMonthDate, setMiniMonthDate] = useState<Date>(new Date());
  const [view, setView] = useState<View>("month");

  const fetchSchedules = () => {
    fetch("/api/schedule", { method: "GET" })
      .then((res) => res.json())
      .then((data) => {
        setRows(data.data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchSchedules();
  }, []);

  const events: CalendarEvent[] = useMemo(
    () =>
      rows.map((row) => ({
        id: row.id,
        title: row.title || "Unnamed Event",
        type: row.type || row.title || "",
        start: new Date(row.start_date),
        end: new Date(row.end_date),
        notes: row.notes,
      })),
    [rows]
  );

  // Set of YYYY-MM-DD strings that have events (shows subtle dot indicators on mini-calendar)
  const eventDateSet = useMemo(() => {
    const set = new Set<string>();
    events.forEach((ev) => {
      const cursor = moment(ev.start).startOf("day");
      const last = moment(ev.end).startOf("day");
      while (cursor.isSameOrBefore(last)) {
        set.add(cursor.format("YYYY-MM-DD"));
        cursor.add(1, "day");
      }
    });
    return set;
  }, [events]);

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return [...events]
      .filter((e) => e.end >= now)
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .slice(0, 5);
  }, [events]);

  const selectedDayEvents = useMemo(() => {
    return events
      .filter((e) => moment(e.start).isSame(currentDate, "day"))
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [events, currentDate]);

  const miniCalendarDays = useMemo(() => {
    const startOfMonth = moment(miniMonthDate).startOf("month");
    const endOfMonth = moment(miniMonthDate).endOf("month");
    const startGrid = startOfMonth.clone().startOf("week");
    const endGrid = endOfMonth.clone().endOf("week");

    const days: moment.Moment[] = [];
    const cursor = startGrid.clone();
    while (cursor.isSameOrBefore(endGrid)) {
      days.push(cursor.clone());
      cursor.add(1, "day");
    }
    return days;
  }, [miniMonthDate]);

  const handleNavigate = (action: "PREV" | "NEXT" | "TODAY") => {
    let nextDate = moment(currentDate);
    if (action === "TODAY") {
      nextDate = moment();
    } else {
      const unit = view === "month" ? "month" : view === "week" ? "week" : "day";
      nextDate = action === "NEXT" ? nextDate.add(1, unit) : nextDate.subtract(1, unit);
    }
    setCurrentDate(nextDate.toDate());
    setMiniMonthDate(nextDate.toDate());
  };

  // Selecting any date in the mini-calendar focuses that date and expands Day view
  const handleMiniDateSelect = (day: moment.Moment) => {
    const next = day.toDate();
    setCurrentDate(next);
    setMiniMonthDate(next);
    setView("day");
  };

  const openNewEventModal = (start?: Date, end?: Date) => {
    const s = start || moment(currentDate).hour(11).minute(0).second(0).toDate();
    const e = end || moment(s).add(1, "hour").toDate();
    setSelected({
      mode: "create",
      date_start: formatSqlDate(s),
      date_end: formatSqlDate(e),
    });
  };

  const eventStyleGetter = (event: CalendarEvent) => {
    const { bg, text } = getEventColor(event.type || event.title);
    return {
      style: {
        backgroundColor: bg,
        color: text,
      },
    };
  };

  if (loading) return <Loading height={200} />;

  return (
    <div className="container-fluid px-0 min-vh-100 bg-canvas  ">
      <div className="d-flex flex-column flex-lg-row min-vh-100">
        {/* LEFT SIDEBAR: Fixed minimum width so all 7 mini-calendar columns always fit */}
        <aside
          className="border-end border-subtle p-3 d-flex flex-column flex-shrink-0"
          style={{ width: "100%", maxWidth: "100%", flexBasis: "276px" }}
        >
          <style jsx>{`
            @media (min-width: 992px) {
              aside {
                width: 276px !important;
                min-width: 276px !important;
              }
            }
          `}</style>

          <button
            onClick={() => openNewEventModal()}
            className="btn btn-primary w-100 py-2 mb-4 fw-bold d-flex align-items-center justify-content-center gap-2"
          >
            <i className="bi bi-plus-lg" />
            <span>New Event</span>
          </button>

          {/* Mini Calendar */}
          <div className="mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3 px-1">
              <span className="fw-bold small text-nowrap">
                {moment(miniMonthDate).format("MMMM YYYY")}
              </span>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMiniMonthDate(moment(miniMonthDate).subtract(1, "month").toDate())
                  }
                  className="btn btn-link p-0 text-muted-slate"
                >
                  <i className="bi bi-chevron-left small" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMiniMonthDate(moment(miniMonthDate).add(1, "month").toDate())
                  }
                  className="btn btn-link p-0 text-muted-slate"
                >
                  <i className="bi bi-chevron-right small" />
                </button>
              </div>
            </div>

            <div
              className="d-grid text-center mb-2"
              style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}
            >
              {["S", "M", "T", "W", "T", "F", "S"].map((d, idx) => (
                <span
                  key={idx}
                  className="text-muted-slate fw-semibold"
                  style={{ fontSize: "0.72rem" }}
                >
                  {d}
                </span>
              ))}
            </div>

            <div
              className="d-grid text-center"
              style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "2px" }}
            >
              {miniCalendarDays.map((day) => {
                const dateKey = day.format("YYYY-MM-DD");
                const isCurrentMonth = day.isSame(miniMonthDate, "month");
                const isSelected = day.isSame(currentDate, "day");
                const isToday = day.isSame(moment(), "day");
                const hasEvent = eventDateSet.has(dateKey);

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => handleMiniDateSelect(day)}
                    className="btn btn-sm p-0 border-0 d-flex flex-column align-items-center justify-content-center mx-auto position-relative"
                    style={{
                      width: 30,
                      height: 30,
                      fontSize: "0.78rem",
                      borderRadius: "0.45rem",
                      backgroundColor: isSelected
                        ? "var(--bs-primary)"
                        : isToday
                        ? "#1c2536"
                        : "transparent",
                      color: isSelected
                        ? "var(--bs-dark)"
                        : isCurrentMonth
                        ? "var(--bs-body-color)"
                        : "#475569",
                      fontWeight: isSelected || isToday ? 700 : 400,
                    }}
                  >
                    <span>{day.date()}</span>
                    {hasEvent && (
                      <span
                        className="rounded-circle position-absolute"
                        style={{
                          width: 4,
                          height: 4,
                          bottom: 3,
                          backgroundColor: isSelected ? "var(--bs-dark)" : "var(--bs-primary)",
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-subtle my-2" />

          {/* Upcoming Events */}
          <div className="mt-3">
            <h2 className="h6 fw-bold mb-3">Upcoming Events</h2>
            <div className="d-flex flex-column gap-2">
              {upcomingEvents.length === 0 ? (
                <p className="text-muted-slate small">No upcoming events scheduled.</p>
              ) : (
                upcomingEvents.map((ev) => {
                  const dotColor = getEventColor(ev.type || ev.title).bg;
                  return (
                    <div
                      key={ev.id}
                      onClick={() =>
                        setSelected({
                          mode: "edit",
                          id: ev.id,
                          title: ev.title,
                          type: ev.type,
                          date_start: formatSqlDate(ev.start),
                          date_end: formatSqlDate(ev.end),
                          notes: ev.notes,
                        })
                      }
                      className="app-card p-3"
                      style={{ cursor: "pointer" }}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span
                          className="rounded-circle flex-shrink-0"
                          style={{ width: 8, height: 8, backgroundColor: dotColor }}
                        />
                        <span className="fw-bold small text-truncate">{ev.title}</span>
                      </div>
                      <div className="text-muted-slate ps-3" style={{ fontSize: "0.75rem" }}>
                        {moment(ev.start).format("ddd, MMM D • h:mm A")}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* MAIN CALENDAR AREA: flex-grow-1 + min-w-0 prevents horizontal overflow */}
        <main className="flex-grow-1 min-w-0 d-flex flex-column">
          {/* Top Custom Toolbar */}
          <div className="p-3 px-4 border-bottom border-subtle d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <div className="btn-group">
                <button
                  type="button"
                  onClick={() => handleNavigate("PREV")}
                  className="btn btn-dark-outline px-3 py-1"
                >
                  <i className="bi bi-chevron-left small" />
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate("NEXT")}
                  className="btn btn-dark-outline px-3 py-1"
                >
                  <i className="bi bi-chevron-right small" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleNavigate("TODAY")}
                className="btn btn-dark-outline px-3 py-1 small fw-semibold"
              >
                Today
              </button>

              <h1 className="h4 fw-bold mb-0 ms-2">
                {view === "day"
                  ? moment(currentDate).format("dddd, MMMM D, YYYY")
                  : moment(currentDate).format("MMMM YYYY")}
              </h1>
            </div>

            {/* Segmented View Switcher */}
            <div
              className="p-1 rounded-3 border border-subtle d-inline-flex"
              style={{ backgroundColor: "#0e141f" }}
            >
              {(["month", "week", "day"] as View[]).map((v) => {
                const active = view === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    className={`btn btn-sm px-3 py-1 text-capitalize border-0 ${
                      active ? "bg-canvas text-light fw-semibold shadow-sm" : "text-muted-slate"
                    }`}
                    style={{ borderRadius: "0.5rem" }}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calendar Body + Day Agenda Split */}
          <div className="row g-0 flex-grow-1">
            <div className={view === "day" ? "col-12 col-xl-8 border-end border-subtle" : "col-12"}>
              <Calendar
                localizer={localizer}
                events={events}
                date={currentDate}
                view={view}
                onNavigate={(d) => {
                  setCurrentDate(d);
                  setMiniMonthDate(d);
                }}
                onView={(v) => setView(v)}
                toolbar={false}
                startAccessor="start"
                endAccessor="end"
                eventPropGetter={eventStyleGetter}
                style={{ height: "calc(100vh - 76px)" }}
                selectable
                onSelectEvent={(event) => {
                  setSelected({
                    mode: "edit",
                    id: event.id,
                    title: event.title,
                    type: event.type,
                    date_start: formatSqlDate(event.start),
                    date_end: formatSqlDate(event.end),
                    notes: event.notes,
                  });
                }}
                onSelectSlot={(slotInfo) => {
                  openNewEventModal(slotInfo.start, slotInfo.end);
                }}
              />
            </div>

            {/* Right Day Summary Panel */}
            {view === "day" && (
              <div className="col-12 col-xl-4 p-4">
                <div className="d-flex justify-content-between align-items-center mb-4">
                  <h2 className="h4 fw-bold mb-0">
                    {moment(currentDate).format("dddd, MMMM D")}
                  </h2>
                  <button
                    type="button"
                    onClick={() => openNewEventModal()}
                    className="btn btn-sm btn-dark-outline px-2 py-1"
                    title="Add event on this day"
                  >
                    <i className="bi bi-plus-lg" />
                  </button>
                </div>

                <div className="d-flex flex-column gap-3">
                  {selectedDayEvents.length === 0 ? (
                    <div className="app-card p-4 text-center text-muted-slate small">
                      No events scheduled for this day.
                    </div>
                  ) : (
                    selectedDayEvents.map((ev) => {
                      const dotColor = getEventColor(ev.type || ev.title).bg;
                      return (
                        <div
                          key={ev.id}
                          onClick={() =>
                            setSelected({
                              mode: "edit",
                              id: ev.id,
                              title: ev.title,
                              type: ev.type,
                              date_start: formatSqlDate(ev.start),
                              date_end: formatSqlDate(ev.end),
                              notes: ev.notes,
                            })
                          }
                          className="app-card p-3"
                          style={{ cursor: "pointer" }}
                        >
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span
                              className="rounded-circle"
                              style={{ width: 9, height: 9, backgroundColor: dotColor }}
                            />
                            <span className="fw-bold">{ev.title}</span>
                          </div>
                          <div className="text-muted-slate small ps-3">
                            {moment(ev.start).format("h:mm A")} -{" "}
                            {moment(ev.end).format("h:mm A")}
                          </div>
                          {ev.notes && (
                            <p className="text-muted-slate small ps-3 mt-2 mb-0">
                              {ev.notes}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Create / Edit Modal */}
      {selected && (
        <CreatePlanModal
          enquiry={selected}
          onClose={() => setSelected(null)}
          onSaved={fetchSchedules}
        />
      )}

      
      <JqueryMin />
      <BootstrapBundle />
      <MomentMin />
      <OverlayScrollbarsInit /> 
      <CustomMin />
    </div>
  );
}