"use client";
import React, { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { useGetMaintenance, useSaveMaintenance } from "@/hooks/useAdmin";
import ButtonSpinner from "@/app/admin/components/ui/ButtonSpinner";

// The cutoff is stored as UTC midnight of the chosen day
const toDateInput = (iso?: string) => (iso ? new Date(iso).toISOString().slice(0, 10) : "2026-12-07");
const fromDateInput = (day: string) => new Date(`${day}T00:00:00.000Z`).toISOString();

const MaintenanceSettings: React.FC = () => {
  const { data, isLoading, error } = useGetMaintenance();
  const { mutate: save, isPending } = useSaveMaintenance();
  const [enabled, setEnabled] = useState(false);
  const [day, setDay] = useState("2026-12-07");
  const dateRef = useRef<HTMLInputElement>(null);

  // Opens the calendar from anywhere on the field or from the icon
  const openPicker = () => {
    try {
      dateRef.current?.showPicker();
    } catch {
      dateRef.current?.focus(); // Browser without showPicker: type the date
    }
  };

  useEffect(() => {
    if (!data) return;
    setEnabled(!!data.enabled);
    setDay(toDateInput(data.usersCreatedBefore));
  }, [data]);

  const handleSave = () => {
    if (!day) {
      toast.error("Please choose a date");
      return;
    }
    const turningOn = enabled && !data?.enabled;
    if (
      turningOn &&
      !window.confirm("Turn on app maintenance? Every app user will be logged out right away.")
    ) {
      return;
    }
    save(
      { enabled, usersCreatedBefore: fromDateInput(day) },
      {
        onSuccess: (response: any) => {
          const ended = response?.data?.sessionsEnded;
          toast.success(
            !enabled
              ? "App maintenance is off"
              : turningOn
                ? `App maintenance is on. ${ended ?? 0} user session${ended === 1 ? "" : "s"} logged out.`
                : "App maintenance settings saved",
          );
        },
        onError: (err: any) =>
          toast.error(err?.response?.data?.message || "Could not save the maintenance settings"),
      },
    );
  };

  const changed = !!data && (enabled !== !!data.enabled || day !== toDateInput(data.usersCreatedBefore));

  return (
    <div className="self-stretch flex flex-col gap-5">
      <div className="self-stretch p-5 bg-neutral-900 rounded-[10px] flex flex-col gap-5">
        <div className="flex items-start justify-between gap-5">
          <div className="flex flex-col gap-1.5">
            <div className="text-white text-base font-semibold font-['Raleway']">App Maintenance</div>
            <div className="text-stone-300 text-sm">
              Turning this on logs out every app user right away. While it is on, users whose
              account was created before the date below can&apos;t log in: the app shows them
              &quot;The app is under maintenance. We&apos;ll notify you when it&apos;s done.&quot; and they get
              a push notification with the same message. Newer accounts can log in again. New
              sign-ups are blocked with the same message. Admin and agent sessions are not affected.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="App maintenance"
            disabled={isLoading}
            onClick={() => setEnabled((v) => !v)}
            className={`relative h-7 w-12 flex-shrink-0 rounded-full transition-colors ${
              enabled ? "bg-rose-500" : "bg-neutral-700"
            } ${isLoading ? "opacity-50" : "cursor-pointer"}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                enabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        <div className="flex flex-col gap-2 max-w-xs">
          <label htmlFor="maintenance-cutoff" className="text-stone-200 text-sm">
            Accounts created before
          </label>
          <div className="relative">
            <input
              id="maintenance-cutoff"
              ref={dateRef}
              type="date"
              value={day}
              disabled={isLoading || isPending}
              onClick={openPicker}
              onChange={(e) => setDay(e.target.value)}
              className="h-11 w-full cursor-pointer rounded-[10px] border border-stone-700 bg-neutral-800 pl-3 pr-11 text-sm text-white outline-none transition-colors hover:border-stone-500 focus:border-rose-400 disabled:cursor-not-allowed disabled:opacity-50 [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-0"
            />
            <button
              type="button"
              aria-label="Choose date"
              disabled={isLoading || isPending}
              onClick={openPicker}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-stone-300 hover:text-rose-400 disabled:opacity-50"
            >
              <CalendarDays className="h-4 w-4" />
            </button>
          </div>
          <span className="text-stone-400 text-xs">
            Click to change the date. Midnight UTC at the start of this day.
          </span>
        </div>

        <div className={`text-sm ${data?.enabled ? "text-rose-400" : "text-stone-400"}`}>
          {isLoading
            ? "Loading..."
            : data?.enabled
              ? `On now: accounts created before ${toDateInput(data.usersCreatedBefore)} can't log in.`
              : "Off now: everyone can log in."}
        </div>
        {error && (
          <div className="text-red-500 text-sm">Could not load the maintenance settings. Please try again.</div>
        )}
      </div>

      <div
        className={`self-stretch h-12 px-5 py-4 bg-rose-500 rounded-[10px] inline-flex justify-center items-center gap-2.5 ${
          isPending || isLoading || !changed ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
        }`}
        onClick={isPending || isLoading || !changed ? undefined : handleSave}
      >
        {isPending && <ButtonSpinner className="text-white" />}
        <div className="justify-start text-white text-sm font-medium font-['Raleway']">
          {isPending ? "Saving..." : "Save Maintenance Settings"}
        </div>
      </div>
    </div>
  );
};

export default MaintenanceSettings;
