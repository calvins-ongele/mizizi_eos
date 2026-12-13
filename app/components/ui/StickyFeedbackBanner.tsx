"use client";

import React from "react";

export type BannerVariant = "danger" | "success" | "warning" | "info" | "primary" | "dark";

export interface StickyBannerState {
  type: BannerVariant;
  text: string;
}

interface StickyFeedbackBannerProps {
  banner: StickyBannerState | null;
  onDismiss: () => void;
  position?: "top" | "bottom";
  title?: string;
}

const VARIANT_STYLES: Record<
  BannerVariant,
  { bg: string; icon: string; defaultLabel: string; closeWhite: boolean }
> = {
  danger: {
    bg: "bg-danger text-white",
    icon: "bi-exclamation-octagon-fill",
    defaultLabel: "Action Failed",
    closeWhite: true,
  },
  success: {
    bg: "bg-success text-white",
    icon: "bi-check-circle-fill",
    defaultLabel: "Success",
    closeWhite: true,
  },
  warning: {
    bg: "bg-warning text-dark",
    icon: "bi-exclamation-triangle-fill",
    defaultLabel: "Attention Required",
    closeWhite: false,
  },
  info: {
    bg: "bg-info text-dark",
    icon: "bi-info-circle-fill",
    defaultLabel: "Notice",
    closeWhite: false,
  },
  primary: {
    bg: "bg-primary text-white",
    icon: "bi-bell-fill",
    defaultLabel: "Update",
    closeWhite: true,
  },
  dark: {
    bg: "bg-dark text-white",
    icon: "bi-shield-exclamation",
    defaultLabel: "System Notice",
    closeWhite: true,
  },
};

export default function StickyFeedbackBanner({
  banner,
  onDismiss,
  position = "bottom",
  title,
}: StickyFeedbackBannerProps) {
  if (!banner || !banner.text) return null;

  const style = VARIANT_STYLES[banner.type] || VARIANT_STYLES.info;
  const positionClass =
    position === "top" ? "fixed-top border-bottom" : "fixed-bottom border-top";

  return (
    <div role="alert" aria-live="assertive"
      className={`${positionClass} ${style.bg} shadow-lg w-100`}
      style={{ zIndex: 1085 }}
    >
      <div className="container-xl py-2 px-3 d-flex align-items-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-2 small">
          <i className={`bi ${style.icon} fs-5 flex-shrink-0`}></i>
          <div>
            <strong className="me-2">{title || style.defaultLabel}:</strong>
            <span>{banner.text}</span>
          </div>
        </div>

        <button
          type="button"
          className={`btn-close flex-shrink-0 ${style.closeWhite ? "btn-close-white" : ""}`}
          aria-label="Dismiss notification"
          onClick={onDismiss}
        />
      </div>
    </div>
  );
}