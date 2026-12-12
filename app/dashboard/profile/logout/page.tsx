'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { BroadCastAndLocate } from '../../components/Logout';

/* ============================================================================
   TYPES
============================================================================ */

export type DevicePlatform = 'desktop' | 'mobile' | 'tablet' | 'unknown';

export interface LoggedInDevice {
  id: string;
  deviceName: string;      // e.g. "Chrome on Windows 11"
  browser: string;         // e.g. "Chrome 131"
  os: string;              // e.g. "Windows 11"
  deviceType: DevicePlatform;
  ipAddress: string;       // e.g. "102.215.32.14"
  location: string;        // e.g. "Nairobi, Kenya"
  lastActive: string;      // e.g. "Active now" or "2 hours ago"
  signedInAt: string;      // e.g. "Dec 8, 2026"
  isCurrent: boolean;
}

/* ============================================================================
   MAIN COMPONENT
============================================================================ */

export default function LoggedInDevicesPage() {
  const [devices, setDevices] = useState<LoggedInDevice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<{
    text: string;
    type: 'success' | 'danger';
  } | null>(null);

  const notify = (text: string, type: 'success' | 'danger' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  /* --------------------------------------------------------------------------
     FETCH ACTIVE SESSIONS / DEVICES FROM API (NO LOCAL FALLBACKS)
  -------------------------------------------------------------------------- */
  const fetchDevices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/devices', { method: 'GET' });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || json.error || 'Failed to load active devices');
      }

      const payload = json.data ?? json;
      setDevices(payload ?? []);
    } catch (err: any) {
      notify(err.message || 'Unable to load logged-in devices.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  /* --------------------------------------------------------------------------
     REVOKE SINGLE DEVICE
  -------------------------------------------------------------------------- */
  const handleRemoveDevice = async (device: LoggedInDevice) => {
    if (device.isCurrent) return;
    const swal = await Swal.fire({
        text:`Sign out "${device.deviceName}" (${device.location})?`, 
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Yes, continue!"
    });
    if (!swal.isConfirmed ) return;

    setRevokingId(device.id);
    try {
      const res = await fetch('/api/auth/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'revoke_device',
          id: device.id,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || json.error || 'Failed to remove device');
      }

      setDevices((prev) => prev.filter((d) => d.id !== device.id));
      notify(`Removed ${device.deviceName}.`);
    } catch (err: any) {
      notify(err.message || 'Could not remove device.', 'danger');
    } finally {
      setRevokingId(null);
    }
  };

  /* --------------------------------------------------------------------------
     REVOKE ALL DEVICES
  -------------------------------------------------------------------------- */
  const handleRemoveAllDevices = async (includeCurrent = false) => {
    const otherCount = devices.filter((d) => !d.isCurrent).length;
    if (!includeCurrent && otherCount === 0) return;

    const confirmText = includeCurrent
      ? 'Sign out of ALL devices including this current session? You will need to log in again.'
      : `Sign out of all ${otherCount} other logged-in device(s)?`;

    const swal = await Swal.fire({
        text:confirmText, 
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Yes, continue!"
    });
    if (!swal.isConfirmed ) return;

    setRevokingAll(true);
    try {
      const res = await fetch('/api/auth/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: includeCurrent ? 'revoke_all' : 'revoke_all_others',
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || json.error || 'Failed to sign out devices');
      }

      if (includeCurrent) {
        setDevices([]);
        notify('All sessions revoked. Redirecting to login...', 'danger');
        BroadCastAndLocate();
        //window.location.href = '/';
      } else {
        setDevices((prev) => prev.filter((d) => d.isCurrent));
        notify(`Signed out ${otherCount} other device(s).`);
      }
    } catch (err: any) {
      notify(err.message || 'Failed to remove devices.', 'danger');
    } finally {
      setRevokingAll(false);
    }
  };

  /* --------------------------------------------------------------------------
     DERIVED STATE
  -------------------------------------------------------------------------- */
  const currentDevice = useMemo(
    () => devices.find((d) => d.isCurrent) ?? null,
    [devices]
  );

  const otherDevices = useMemo(
    () => devices.filter((d) => !d.isCurrent),
    [devices]
  );

  const getDeviceIcon = (type: DevicePlatform) => {
    switch (type) {
      case 'mobile':
        return 'bi-phone';
      case 'tablet':
        return 'bi-tablet';
      case 'desktop':
        return 'bi-laptop';
      default:
        return 'bi-display';
    }
  };

  return (
    <div className="container-fluid p-4 p-md-5 min-vh-100 bg-canvas text-light">
      {/* Feedback Toast */}
      {toastMsg && (
        <div
          className="position-fixed top-0 end-0 m-4 px-4 py-3 rounded-3 shadow-lg d-flex align-items-center gap-2"
          style={{
            zIndex: 1090,
            backgroundColor: toastMsg.type === 'success' ? '#132a1c' : '#2c1218',
            border: `1px solid ${toastMsg.type === 'success' ? '#22c55e' : '#ef4444'}`,
            color: '#f8fafc',
          }}
        >
          <i
            className={`bi ${
              toastMsg.type === 'success'
                ? 'bi-check-circle-fill text-success'
                : 'bi-exclamation-triangle-fill text-danger'
            }`}
          />
          <span className="small fw-medium">{toastMsg.text}</span>
        </div>
      )}

      {/* Header & Bulk Actions */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-3 mb-1">
            <h1 className="h3 fw-bold mb-0">Logged-In Devices</h1>
            <span className="badge rounded-pill px-3 py-2 bg-panel border border-subtle text-lime fw-semibold">
              {devices.length} active {devices.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>
          <p className="text-muted-slate small mb-0">
            Manage browsers and devices currently signed into your account. Remove any unrecognized session immediately.
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            onClick={fetchDevices}
            disabled={loading || revokingAll}
            className="btn btn-dark-outline px-3 py-2 small fw-medium d-flex align-items-center gap-2"
          >
            <i className="bi bi-arrow-clockwise" />
            <span>Refresh</span>
          </button>

          {otherDevices.length > 0 && (
            <button
              type="button"
              onClick={() => handleRemoveAllDevices(false)}
              disabled={revokingAll}
              className="btn btn-outline-danger px-3 py-2 small fw-semibold d-flex align-items-center gap-2"
            >
              <i className="bi bi-box-arrow-right" />
              <span>
                {revokingAll
                  ? 'Removing...'
                  : `Remove All Other Devices (${otherDevices.length})`}
              </span>
            </button>
          )}

          {devices.length > 0 && (
            <button
              type="button"
              onClick={() => handleRemoveAllDevices(true)}
              disabled={revokingAll}
              className="btn btn-danger px-3 py-2 small fw-semibold d-flex align-items-center gap-2"
            >
              <i className="bi bi-shield-x" />
              <span>Sign Out All Devices</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="app-card p-5 text-center text-muted-slate small">
          <div className="spinner-border spinner-border-sm text-lime me-2" role="status" />
          Loading active devices...
        </div>
      ) : devices.length === 0 ? (
        <div className="app-card p-5 text-center">
          <div
            className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
            style={{ width: 52, height: 52, backgroundColor: '#182234' }}
          >
            <i className="bi bi-laptop text-muted-slate fs-4" />
          </div>
          <h2 className="h5 fw-bold mb-1">No active sessions found</h2>
          <p className="text-muted-slate small mb-0">
            There are currently no logged-in devices returned for this account.
          </p>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          {/* Current Session Card */}
          {currentDevice && (
            <div>
              <div
                className="text-uppercase text-muted-slate fw-semibold mb-2"
                style={{ fontSize: '0.72rem', letterSpacing: '0.05em' }}
              >
                This Device
              </div>
              <div className="app-card-active p-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                  <div className="d-flex align-items-center gap-3">
                    <div
                      className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 bg-lime-soft text-lime"
                      style={{ width: 48, height: 48 }}
                    >
                      <i className={`bi ${getDeviceIcon(currentDevice.deviceType)} fs-4`} />
                    </div>
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <h2 className="h6 fw-bold mb-0">{currentDevice.deviceName}</h2>
                        <span
                          className="badge rounded-pill px-2 py-1 fw-semibold"
                          style={{
                            backgroundColor: 'rgba(180, 247, 54, 0.16)',
                            color: '#b4f736',
                            fontSize: '0.7rem',
                          }}
                        >
                          Current Session
                        </span>
                      </div>
                      <div className="text-muted-slate small d-flex flex-wrap gap-3">
                        <span>
                          <i className="bi bi-geo-alt me-1" />
                          {currentDevice.location}
                        </span>
                        <span>
                          <i className="bi bi-globe2 me-1" />
                          {currentDevice.ipAddress}
                        </span>
                        <span>
                          <i className="bi bi-clock me-1 text-lime" />
                          {currentDevice.lastActive || 'Active now'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="text-muted-slate small">
                    Signed in {currentDevice.signedInAt}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Other Logged-In Devices List */}
          <div>
            <div
              className="text-uppercase text-muted-slate fw-semibold mb-2"
              style={{ fontSize: '0.72rem', letterSpacing: '0.05em' }}
            >
              Other Signed-In Devices ({otherDevices.length})
            </div>

            {otherDevices.length === 0 ? (
              <div className="app-card p-4 text-center text-muted-slate small">
                You are only signed in on this current device.
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {otherDevices.map((device) => {
                  const isRemoving = revokingId === device.id;
                  return (
                    <div key={device.id} className="app-card p-4">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 text-light"
                            style={{
                              width: 46,
                              height: 46,
                              backgroundColor: 'rgba(255,255,255,0.05)',
                            }}
                          >
                            <i className={`bi ${getDeviceIcon(device.deviceType)} fs-5`} />
                          </div>

                          <div>
                            <h3 className="h6 fw-bold mb-1">{device.deviceName}</h3>
                            <div className="text-muted-slate small d-flex flex-wrap gap-3">
                              <span>
                                <i className="bi bi-geo-alt me-1" />
                                {device.location}
                              </span>
                              <span>
                                <i className="bi bi-globe2 me-1" />
                                {device.ipAddress}
                              </span>
                              <span>
                                <i className="bi bi-clock-history me-1" />
                                Last active: {device.lastActive}
                              </span>
                              <span>Signed in: {device.signedInAt}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isRemoving || revokingAll}
                          onClick={() => handleRemoveDevice(device)}
                          className="btn btn-sm btn-outline-danger px-3 py-2 fw-medium d-flex align-items-center gap-2"
                        >
                          <i className="bi bi-trash" />
                          <span>{isRemoving ? 'Removing...' : 'Remove'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}