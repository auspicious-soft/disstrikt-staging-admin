"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, Plus, Tag, User, CheckCircle2, X } from "lucide-react";
import { ArrowSeparateVertical } from "iconoir-react";
import { useDebouncedValue } from "@/hooks/useDebounce";
import { JobCard } from "@/app/components/JobCard";
import { useRouter } from "next/navigation";
import { useGetJobJunction } from "@/hooks/useAdmin";
import Pagination from "@/app/components/Pagination";
import { useCountry } from "@/app/components/CountryContext";
import Loader from "../components/ui/Loader";
import { usePanel } from "@/app/components/PanelContext";
import { DOME_POSTED_BY, JOB_POSTED_BY_OPTIONS, JOB_ROLE_FILTER_OPTIONS } from "@/lib/jobLabels";

type Option = { label: string; value: string };

// The filter selects use upper-case labels
const upperLabel = (option: Option): Option => ({ ...option, label: option.label.toUpperCase() });

const filterOptions: Record<"postedBy" | "role" | "status" | "applied", Option[]> = {
  // Agent panel only: jobs one of the agent's models applied to
  applied: [
    { label: "All Jobs", value: "" },
    { label: "My Models Applied", value: "true" },
    { label: "Posted By Me", value: "mine" },
  ],
  // "DISTRIKT" (the API's value; shown as DISSTRIKT) = posted from the admin panel (the API filters on no app user),
  // "DOME" = posted by any app user
  postedBy: [
    { label: "Posted By", value: "" },
    { label: "DISSTRIKT", value: "DISTRIKT" },
    { label: "DOME USERS", value: DOME_POSTED_BY },
    ...JOB_POSTED_BY_OPTIONS.filter((option) => option.value !== "FOUNDER").map(upperLabel),
  ],
  role: [{ label: "Role", value: "" }, ...JOB_ROLE_FILTER_OPTIONS.map(upperLabel)],
  status: [
    { label: "Status", value: "" },
    { label: "Completed", value: "Completed" },
    { label: "Pending", value: "Pending" },
  ],
};

const FilterSelect = ({
  options,
  value,
  onChange,
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) => (
  <label className="relative block w-full sm:w-[150px]">
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-10 w-full appearance-none rounded-[8px] border border-[#2A2A2E] bg-[#151518] px-4 pr-9 text-[13px] text-stone-100 outline-none focus:border-[#EF476F]"
    >
      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
          className="bg-[#151518] text-stone-100"
        >
          {option.label}
        </option>
      ))}
    </select>
    <ArrowSeparateVertical className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
  </label>
);

const JobJunction: React.FC = () => {
  const router = useRouter();
  const { kind, jobsPath } = usePanel();
  const isAgent = kind === "agent";
  const [applied, setApplied] = useState(filterOptions.applied[0].value);
  const [postedBy, setPostedBy] = useState(filterOptions.postedBy[0].value);
  const [role, setRole] = useState(filterOptions.role[0].value);
  const [status, setStatus] = useState(filterOptions.status[0].value);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(12);
  // Ignore leading/trailing spaces and collapse repeated spaces in the search term
  const debouncedSearch = useDebouncedValue(search.trim().replace(/\s+/g, " "), 500);
  const { country } = useCountry();
  const { data, isPending } = useGetJobJunction({
    search: debouncedSearch,
    page,
    limit,
    country,
    status,
    role,
    postedBy,
    applied: isAgent && applied === "true",
    mine: isAgent && applied === "mine",
  });
  const jobs = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const totalPages = pagination?.totalPages ?? 1;
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, postedBy, role, status, country, applied]);
  return (
    <main className="min-h-screen w-full text-stone-100">
      <div className="mb-6 flex justify-end flex-col gap-3 sm:flex-row sm:items-center">
        {/* <div className="flex flex-1 flex-col gap-3 sm:flex-row"> */}
        {isAgent && (
          <FilterSelect
            options={filterOptions.applied}
            value={applied}
            onChange={setApplied}
          />
        )}
        <FilterSelect
          options={filterOptions.postedBy}
          value={postedBy}
          onChange={setPostedBy}
        />
        <FilterSelect
          options={filterOptions.role}
          value={role}
          onChange={setRole}
        />
        <FilterSelect
          options={filterOptions.status}
          value={status}
          onChange={setStatus}
        />
        <label className="relative block w-full sm:w-[220px]">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search"
            className="h-10 w-full rounded-[8px] border border-[#2A2A2E] bg-[#151518] pl-4 pr-4 text-[13px] text-stone-300 outline-none placeholder:text-stone-500 focus:border-[#EF476F]"
          />
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
        </label>
        {/* </div> */}
        <button
          className="flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[#EF476F] px-4 text-sm font-medium text-white hover:bg-[#e13a63]"
          onClick={() => router.push(`${jobsPath}/post-job`)}
        >
          <Plus className="h-4 w-4" />
          Post A New Job
        </button>
      </div>

      {isPending ? (
        <Loader />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard
                key={job._id}
                job={job}
                href={`${jobsPath}/${job._id}`}
                isjob={true}
                // Agents manage only the jobs they posted
                readOnly={isAgent && !job.isMine}
              />
            ))}
          </div>

          {jobs.length === 0 && (
            <p className="mt-10 text-center text-[13px] text-white">
              No jobs found.
            </p>
          )}

          {totalPages > 1 && (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </main>
  );
};

export default JobJunction;
