"use client";

import { Toast } from "@/app/components/Toast";
import { useState } from "react";
import CreatableSelect from "react-select/creatable";

type SelectOption = {
  label: string;
  value: string;
};

export type SchedulePayload = {
  mode: "create" | "edit";
  id?: number;
  title?: string;
  type?: string;
  date_start: string;
  date_end: string;
  notes?: string;
};

const OPTIONS: SelectOption[] = [
  { value: "Meeting", label: "Meeting" },
  { value: "Interview", label: "Interview" },
  { value: "Task", label: "Task" },
  { value: "Stock", label: "Stock" },
  { value: "Maintenance", label: "Maintenance" },
  { value: "Finance", label: "Finance" },
  { value: "Customer", label: "Customer" },
  { value: "Marketing", label: "Marketing" },
  { value: "Reminder", label: "Reminder" },
  { value: "Delivery", label: "Delivery" },
  { value: "Audit", label: "Audit" },
  { value: "Therapy Session", label: "Therapy Session" },
];

export default function CreatePlanModal({
  enquiry,
  onClose,
  onSaved,
}: {
  enquiry: SchedulePayload;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = enquiry.mode === "edit";

  const [title, setTitle] = useState<SelectOption | null>(
    enquiry.title ? { label: enquiry.title, value: enquiry.title } : null
  );
  const [category, setCategory] = useState<SelectOption | null>(
    enquiry.type ? { label: enquiry.type, value: enquiry.type } : null
  );
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function saveSchedule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!title?.value) {
      setError("Title is required");
      setLoading(false);
      return;
    }

    const form = new FormData(e.currentTarget);
    const payload = {
      id: enquiry.id,
      title: title.value,
      type: category?.value || title.value,
      start_time: form.get("start_time"),
      end_time: form.get("end_time"),
      notes: form.get("notes"),
    };

    const endpoint = isEdit ? "/api/schedule/update" : "/api/schedule/create";
    const method = isEdit ? "PUT" : "POST";

    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setLoading(false);
    const result = await response.json();

    if (response.ok) {
      Toast({
        success: true,
        duration: 5000,
        msg: isEdit ? "Schedule updated successfully." : "Schedule created successfully.",
      });
      onSaved();
      onClose();
      return;
    }

    if (result?.message === "Invalid or expired token. Please login again") {
      window.location.href = "/";
      Toast({ success: false, msg: "Invalid or expired token. Please login again" });
      return;
    }

    setError(result?.message || "An error occurred!");
  }

  async function deleteSchedule() {
    if (!enquiry.id) return;
    setDeleting(true);
    setError("");

    const response = await fetch("/api/schedule/delete", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: enquiry.id }),
    });

    setDeleting(false);
    if (response.ok) {
      Toast({ success: true, duration: 5000, msg: "Event deleted." });
      onSaved();
      onClose();
    } else {
      const result = await response.json().catch(() => ({}));
      setError(result?.message || "Failed to delete event.");
    }
  }

  const selectStyles = {
    control: (base: any) => ({
      ...base,
      backgroundColor: "#0a0f18",
      borderColor: "#1c2536",
      color: "#f1f5f9",
    }),
    menu: (base: any) => ({
      ...base,
      backgroundColor: "#0e141f",
      border: "1px solid #1c2536",
    }),
    option: (base: any, state: any) => ({
      ...base,
      backgroundColor: state.isFocused ? "#1c2536" : "#0e141f",
      color: "#f1f5f9",
    }),
    singleValue: (base: any) => ({ ...base, color: "#f1f5f9" }),
    input: (base: any) => ({ ...base, color: "#f1f5f9" }),
  };

  return (
    <div
      className="modal d-block"
      tabIndex={-1}
      style={{ backgroundColor: "rgba(0, 0, 0, 0.7)" }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content bg-panel border border-subtle text-light rounded-4">
          <div className="modal-header border-subtle">
            <h2 className="modal-title h5 fw-bold">
              {isEdit ? "Modify Schedule" : "Save Schedule"}
            </h2>
            <button
              type="button"
              className="btn-close btn-close-white"
              onClick={onClose}
            />
          </div>

          <form onSubmit={saveSchedule}>
            <div className="modal-body">
              <div className="mb-3">
                <label className="form-label small text-muted-slate">Title</label>
                <CreatableSelect
                  isClearable
                  options={OPTIONS}
                  value={title}
                  onChange={setTitle}
                  placeholder="Select or type an event title"
                  styles={selectStyles}
                />
              </div>

              <div className="mb-3">
                <label className="form-label small text-muted-slate">Category / Color Tag</label>
                <CreatableSelect
                  isClearable
                  options={OPTIONS}
                  value={category}
                  onChange={setCategory}
                  placeholder="Optional color category (e.g., Meeting, Task)"
                  styles={selectStyles}
                />
              </div>

              <div className="row g-3 mb-3">
                <div className="col-6">
                  <label className="form-label small text-muted-slate">Starting Time</label>
                  <input
                    required
                    name="start_time"
                    className="form-control search-input-dark small"
                    defaultValue={enquiry.date_start}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small text-muted-slate">End Time</label>
                  <input
                    required
                    name="end_time"
                    className="form-control search-input-dark small"
                    defaultValue={enquiry.date_end}
                  />
                </div>
              </div>

              <div className="mb-2">
                <label className="form-label small text-muted-slate">Notes</label>
                <textarea
                  name="notes"
                  rows={3}
                  className="form-control search-input-dark small"
                  defaultValue={enquiry.notes || ""}
                />
              </div>

              {error && <div className="alert alert-danger py-2 small mt-3 mb-0">{error}</div>}
            </div>

            <div className="modal-footer border-subtle d-flex justify-content-between">
              {isEdit ? (
                <button
                  type="button"
                  onClick={deleteSchedule}
                  disabled={deleting}
                  className="btn btn-outline-danger btn-sm px-3"
                >
                  <i className="bi bi-trash me-1" />
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              ) : (
                <div />
              )}

              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn btn-dark-outline px-3 small"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-lime px-4 small"
                >
                  {loading ? "Saving..." : isEdit ? "Update" : "Save"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}