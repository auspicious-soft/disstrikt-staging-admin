"use client";

import { generateSignedUrlToUploadOn } from "@/actions";
import LocationPickerModal from "@/app/components/LocationPickerModal";
import {
  CreateJobAdmin,
  useGetJobById,
  useUpdateJobAdmin,
} from "@/hooks/useAdmin";
import axios from "axios";
import { NavArrowDownSolid } from "iconoir-react";
import {
  Calendar,
  ChevronDown,
  Clock3,
  Paperclip,
  Plus,
  X,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import ImageLightbox from "@/app/components/ImageLightbox";
import { toast } from "sonner";
import Loader from "../../components/ui/Loader";
import { CITY_MAP } from "@/config/city";
import ButtonSpinner from "@/app/admin/components/ui/ButtonSpinner";
import { usePanel } from "@/app/components/PanelContext";
import {
  JOB_COMPENSATION_OPTIONS,
  JOB_POST_USER_MODES,
  JOB_USER_MODE_OPTIONS,
} from "@/lib/jobLabels";

type FieldProps = {
  label: string;
  children: React.ReactNode;
  className?: string;
};

type TextInputProps = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  type?: React.HTMLInputTypeAttribute;
  icon?: React.ReactNode;
  className?: string;
  min?: string; // restricts date/time/number inputs (e.g. blocks past dates)
  max?: string;
  required?: boolean;
};

type SelectOption = string | { label: string; value: string };

type SelectFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
};
type CheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};
// Lookup map to translate the country label into the API's expected code.
const COUNTRY_CODE_MAP: Record<string, string> = {
  Netherlands: "NL",
  Belgium: "BE",
  France: "FR",
  Spain: "ES",
  "United Kingdom": "UK",
  UK: "UK",
  "United States": "US",
};

// Reverse of COUNTRY_CODE_MAP, for jobs saved with only a countryCode
const COUNTRY_NAME_BY_CODE: Record<string, string> = {
  NL: "Netherlands",
  BE: "Belgium",
  FR: "France",
  ES: "Spain",
  UK: "United Kingdom",
  GB: "United Kingdom",
  US: "United States",
};

// Multi-select niche options for MODEL jobs.
const NICHE_OPTIONS = [
  "Fashion",
  "Commercial",
  "Editorial",
  "Fitness",
  "Swimwear",
  "Lingrie",
  "Runway",
  "Influencer",
  "Acting",
  "Content Creation",
  "Hostess",
  "Other",
];

type FlagOption = { key: string; label: string };
type Flags = Record<string, boolean>;

// Style of photographer / MUA-hairstylist jobs (job.style). The app's form
// offers Lifestyle too; the Job Junction filter reads these keys.
const STYLE_OPTIONS: FlagOption[] = [
  { key: "fashion", label: "Fashion" },
  { key: "beauty", label: "Beauty" },
  { key: "commercial", label: "Commercial" },
  { key: "editorial", label: "Editorial" },
  { key: "lifestyle", label: "Lifestyle" },
  { key: "product", label: "Product" },
  { key: "other", label: "Other" },
];

// "How many pictures": its amount is job.numberOfPictures (0-100)
const PICTURES_DELIVERABLE = "picturesAmount";
const MAX_PICTURES = 100;

// The fields each role's job adds, same as the app's post-job form.
// MODEL jobs use gender / age / height / niche instead.
const ROLE_FIELDS: Record<
  string,
  {
    equipment: FlagOption[];
    deliverables: FlagOption[];
    wardrobe: boolean; // Wardrobe / Accessories Required
  }
> = {
  PHOTOGRAPHER: {
    equipment: [
      { key: "studio", label: "Studio" },
      { key: "lighting", label: "Lighting" },
      { key: "drone", label: "Drone" },
      { key: "video", label: "Video" },
    ],
    deliverables: [
      { key: "rawImages", label: "Raw Images" },
      { key: "editedImages", label: "Edited Images" },
      { key: "btsContent", label: "BTS Content" },
    ],
    wardrobe: false,
  },
  STYLIST: {
    equipment: [
      { key: "salon", label: "Salon" },
      { key: "makeUpMirror", label: "Make Up Mirror" },
      { key: "highChair", label: "High Chair" },
      { key: "makeUpProducts", label: "Make Up Products" },
    ],
    deliverables: [
      { key: "btsContent", label: "BTS Content" },
      { key: PICTURES_DELIVERABLE, label: "How many pictures" },
    ],
    wardrobe: true,
  },
};

// What the role picker says each role's job asks for
const ROLE_HINTS: Record<string, string> = {
  MODEL: "Model jobs ask for gender, age, height and niche.",
  PHOTOGRAPHER:
    "Photographer jobs ask for style, equipment and deliverables (raw, edited, BTS).",
  STYLIST:
    "MUA/Hairstylist jobs ask for style, equipment, deliverables (BTS, how many pictures) and wardrobe / accessories.",
};

// Only the given keys, true when saved as true
const pickFlags = (options: FlagOption[], saved?: Flags | null): Flags =>
  Object.fromEntries(options.map(({ key }) => [key, Boolean(saved?.[key])]));

type DateTimeEntry = { date: string; time: string };
const sectionClass =
  "rounded-md border border-stone-700 px-2.5 py-2.5 text-sm font-medium";
const labelClass =
  "mb-2 block text-sm  font-medium leading-none text-stone-200";
const controlClass =
  "h-9 w-full rounded border border-stone-700 bg-transparent px-3 text-[10px] font-normal text-stone-200 outline-none transition-colors placeholder:text-stone-500 focus:border-rose-500";

const Field = ({ label, children, className = "" }: FieldProps) => (
  <label className={`block min-w-0 ${className}`}>
    <span className={labelClass}>{label}</span>
    {children}
  </label>
);

const TextInput = ({
  label,
  placeholder,
  value,
  onChange,
  type = "text",
  icon,
  className = "",
  min,
  max,
  required = true,
}: TextInputProps) => (
  <Field label={label} className={className}>
    <div className="relative">
      <input
        type={type}
        required={required}
        placeholder={placeholder}
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          // Force the native date/time picker modal to open on click,
          // not just when the tiny built-in icon is clicked.
          const target = e.target as HTMLInputElement & {
            showPicker?: () => void;
          };
          if ((type === "date" || type === "time") && target.showPicker) {
            try {
              target.showPicker();
            } catch {
              // showPicker can throw if called too rapidly or is unsupported - ignore
            }
          }
        }}
        className={`${controlClass} ${icon ? "pr-9" : ""}`}
      />
      {icon && (
        <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 text-stone-500">
          {icon}
        </span>
      )}
    </div>
  </Field>
);

const SelectField = ({
  label,
  value,
  onChange,
  options,
  className = "",
}: SelectFieldProps) => (
  <Field label={label} className={className}>
    <div className="relative">
      <select
        value={value}
        required
        onChange={(e) => onChange(e.target.value)}
        className={`${controlClass} appearance-none pr-9`}
      >
        {options.map((option) => {
          const optionValue =
            typeof option === "string" ? option : option.value;
          const optionLabel =
            typeof option === "string" ? option : option.label;

          return (
            <option
              key={optionValue}
              value={optionValue}
              className="bg-neutral-900 text-sm font-normal text-stone-100"
            >
              {optionLabel}
            </option>
          );
        })}
      </select>
      <NavArrowDownSolid className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
    </div>
  </Field>
);

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <section className={sectionClass}>
    <h2 className="mb-4 text-sm font-medium leading-4 text-stone-100">
      {title}
    </h2>
    {children}
  </section>
);

const Checkbox = ({ label, checked, onChange }: CheckboxProps) => (
  <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-300">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-4 w-4 cursor-pointer accent-rose-500"
    />
    <span>{label}</span>
  </label>
);

// Keeps only digits and one decimal point, for fields that take a number
const toNumberText = (value: string): string => {
  const [whole, ...rest] = value.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("")}` : whole;
};

const parseNumericValue = (value: string): number => {
  const match = value.match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
};

const formatEnumValue = (value?: string | null): string => {
  if (!value) return "";
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

// Returns today's date as YYYY-MM-DD, matching the format <input type="date"> expects.
const getTodayISO = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Returns the current time as HH:MM, matching the format <input type="time"> expects.
const getCurrentTimeHHMM = (): string => {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

const formatDateInputValue = (value?: string | null): string => {
  if (!value) return "";
  const dateOnly = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (dateOnly) return dateOnly;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const PostJobPage = () => {
  const params = useParams<{ id?: string }>();
  const editId = params?.id;
  const isEditMode = Boolean(editId);
  const { mutate: createJob, isPending: isCreating } = CreateJobAdmin();
  const { mutateAsync: updateJob, isPending: isUpdating } = useUpdateJobAdmin();
  const { data: existingJobData, isError: isJobError } = useGetJobById({
    id: editId,
    status: "ALL",
    page: 1,
    limit: 10,
  });
  const router = useRouter();
  // Back to the panel's own Job Junction (admin or agent)
  const { jobsPath } = usePanel();
  const [userMode, setUserMode] = useState("MODEL");
  const [title, setTitle] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [existingImage, setExistingImage] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [dates, setDates] = useState<DateTimeEntry[]>([{ date: "", time: "" }]);
  const [address, setAddress] = useState("");
  const [country, setCountry] = useState("Select");
  const [city, setCity] = useState("Select");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [compensationType, setCompensationType] = useState("PAID");
  const [currency, setCurrency] = useState("GBP");
  const [amount, setAmount] = useState("");
  const [minExperience, setMinExperience] = useState("");
  const [maxExperience, setMaxExperience] = useState("");
  const [gender, setGender] = useState("Male");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [minHeight, setMinHeight] = useState("");
  const [maxHeight, setMaxHeight] = useState("");
  const [niches, setNiches] = useState<string[]>([]);
  const [numberOfPictures, setNumberOfPictures] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [existingReferences, setExistingReferences] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  // One stable preview URL per picked file, freed when the file list changes
  const [referenceFileUrls, setReferenceFileUrls] = useState<string[]>([]);
  useEffect(() => {
    const urls = referenceFiles.map((file) => URL.createObjectURL(file));
    setReferenceFileUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [referenceFiles]);
  // Existing images first, then new files: the same order as the grid below
  const referencePreviewUrls = [
    ...existingReferences.map((reference) =>
      reference.startsWith("http")
        ? reference
        : `${process.env.NEXT_AWS_S3_BASE_URL}${reference}`,
    ),
    ...referenceFileUrls,
  ];
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [travelCovered, setTravelCovered] = useState(false);
  // Photographer / stylist checkboxes, keyed like the job's saved objects
  const [style, setStyle] = useState<Flags>({});
  const [equipmentRequired, setEquipmentRequired] = useState<Flags>({});
  const [deliverables, setDeliverables] = useState<Flags>({});
  const [wardrobeRequired, setWardrobeRequired] = useState(false);
  const [accessoriesRequired, setAccessoriesRequired] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  // The job whose values are in the form, so a background refetch doesn't
  // overwrite the admin's edits
  const [loadedJobId, setLoadedJobId] = useState<string | null>(null);

  // Computed once per render; used as the `min` bound for date/time pickers.
  const todayISO = getTodayISO();

  useEffect(() => {
    const job = existingJobData?.data?.revisedData;
    // The query can briefly hold another job's data (placeholderData)
    if (!isEditMode || !job || String(job._id) !== String(editId)) return;
    if (loadedJobId === String(editId)) return;
    setLoadedJobId(String(editId));

    const startDate = job.startDateTime ? new Date(job.startDateTime) : null;
    const schedule = job.schedule?.length
      ? job.schedule.map((entry: { date?: string; time?: string }) => ({
          date: formatDateInputValue(entry.date),
          time: entry.time || "",
        }))
      : [
          {
            date: startDate ? startDate.toISOString().slice(0, 10) : "",
            time: startDate ? startDate.toTimeString().slice(0, 5) : "",
          },
        ];

    // Roles that can no longer be posted (Designer, Actor, Content Creator)
    // leave the field empty so the admin picks one of the current roles
    const jobUserMode = job.userMode || "MODEL";
    setUserMode(JOB_POST_USER_MODES.includes(jobUserMode) ? jobUserMode : "");
    setTitle(job.title || job.en?.title || "");
    setDescription(job.description || job.en?.description || "");
    setCompanyName(job.companyName || job.en?.companyName || "");
    setDates(schedule);
    setAddress(job.location || job.en?.location || "");
    setCountry(
      job.country ||
        COUNTRY_NAME_BY_CODE[String(job.countryCode ?? "").toUpperCase()] ||
        "Select",
    );
    setCity(job.city || "Select");
    setCompensationType(job.compensationType || "PAID");
    setCurrency(String(job.currency || "GBP").toUpperCase());
    setAmount(job.pay == null ? "" : String(job.pay));

    // Experience (falls back to the old "1-2" style string for legacy jobs)
    const legacyExp = String(job.experience ?? "").match(
      /(\d+)\s*(?:-\s*(\d+))?/,
    );
    setMinExperience(
      job.minExperience != null
        ? String(job.minExperience)
        : (legacyExp?.[1] ?? ""),
    );
    setMaxExperience(
      job.maxExperience != null
        ? String(job.maxExperience)
        : (legacyExp?.[2] ?? ""),
    );

    // Jobs posted from the app can store "BOTH", which the form calls "Any"
    const savedGender = formatEnumValue(job.gender || job.en?.gender);
    // Non-model jobs save no gender
    setGender(savedGender === "Both" ? "Any" : savedGender || "Male");
    // Empty = no limit. Older admin jobs saved 0 for an empty field (which
    // hid the job from every model), so 0 also loads as empty.
    const limitText = (value?: number | null) => (value ? String(value) : "");
    setMinAge(limitText(job.minAge));
    setMaxAge(limitText(job.maxAge));
    setMinHeight(limitText(job.minHeightInCm));
    setMaxHeight(limitText(job.maxHeightInCm));

    // Niche: stored as "Fashion,Fitness" (older jobs: one value or an array).
    // Other roles' jobs store their style labels there, so only models read it.
    setNiches(
      jobUserMode !== "MODEL"
        ? []
        : (Array.isArray(job.niche)
            ? job.niche
            : String(job.niche ?? "").split(",")
          )
            .map((n: string) => n.trim())
            .filter(Boolean),
    );

    // Photographer / stylist checkboxes: only the keys the job's role uses
    const roleFields = ROLE_FIELDS[jobUserMode];
    setStyle(roleFields ? pickFlags(STYLE_OPTIONS, job.style) : {});
    setEquipmentRequired(
      roleFields ? pickFlags(roleFields.equipment, job.equipmentRequired) : {},
    );
    setDeliverables(
      roleFields ? pickFlags(roleFields.deliverables, job.deliverables) : {},
    );
    // "How many pictures" (stylist): its amount
    setNumberOfPictures(
      job.numberOfPictures == null ? "" : String(job.numberOfPictures),
    );
    setWardrobeRequired(Boolean(roleFields?.wardrobe && job.wardrobeRequired));
    setAccessoriesRequired(
      Boolean(roleFields?.wardrobe && job.accessoriesRequired),
    );

    setTravelCovered(Boolean(job.travelCovered));
    setAdditionalNotes(job.additionalNotes || "");
    setLat(job.lat ?? null);
    setLng(job.lng ?? null);
    setExistingImage(job.image || null);
    setExistingReferences(job.uploadReference || []);
  }, [existingJobData, isEditMode, editId, loadedJobId]);

  const updateDate = (index: number, value: string) => {
    setDates((prev) =>
      prev.map((d, i) => (i === index ? { ...d, date: value } : d)),
    );
  };

  const updateTime = (index: number, value: string) => {
    setDates((prev) =>
      prev.map((d, i) => (i === index ? { ...d, time: value } : d)),
    );
  };

  const addDateRow = () =>
    setDates((prev) => [...prev, { date: "", time: "" }]);

  const removeDateRow = (index: number) => {
    setDates((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== index) : prev,
    );
  };

  // Each role asks for its own fields: switching role clears the previous
  // role's choices (as the app's form does), so none are saved by mistake
  const handleUserModeChange = (nextMode: string) => {
    if (nextMode === userMode) return;
    setUserMode(nextMode);
    setStyle({});
    setEquipmentRequired({});
    setDeliverables({});
    setNumberOfPictures("");
    setWardrobeRequired(false);
    setAccessoriesRequired(false);
    setNiches([]);
  };

  const roleFields = ROLE_FIELDS[userMode];
  const isModelJob = userMode === "MODEL";
  const wantsPictures = Boolean(deliverables[PICTURES_DELIVERABLE]);

  const toggleNiche = (value: string, checked: boolean) => {
    setNiches((prev) =>
      checked
        ? [...prev.filter((n) => n !== value), value]
        : prev.filter((n) => n !== value),
    );
  };

  // The country's cities, plus the current one when it isn't listed (a saved
  // or geocoded city), so it still shows as selected
  const countryCities = CITY_MAP[country] || [];
  const cityOptions = [
    "Select",
    ...countryCities,
    ...(city !== "Select" && !countryCities.includes(city) ? [city] : []),
  ];

  // Picking another country clears a city that isn't in it
  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    setCity((prevCity) =>
      (CITY_MAP[nextCountry] || []).includes(prevCity) ? prevCity : "Select",
    );
  };

  const normalizeCountryValue = (
    countryCode?: string,
    countryName?: string,
  ) => {
    const normalizedCode = countryCode?.toUpperCase() || "";
    const normalizedName = countryName?.toLowerCase() || "";

    if (
      ["FR", "FRA", "FRANCE"].includes(normalizedCode) ||
      normalizedName.includes("france")
    ) {
      return "France";
    }
    if (
      ["GB", "UK", "GBR", "UNITED KINGDOM"].includes(normalizedCode) ||
      normalizedName.includes("united kingdom")
    ) {
      return "United Kingdom";
    }
    if (
      ["ES", "ESP", "SPAIN"].includes(normalizedCode) ||
      normalizedName.includes("spain")
    ) {
      return "Spain";
    }
    if (
      ["NL", "NLD", "NETHERLANDS", "THE NETHERLANDS"].includes(
        normalizedCode,
      ) ||
      normalizedName.includes("netherlands")
    ) {
      return "Netherlands";
    }
    if (
      ["US", "USA", "UNITED STATES"].includes(normalizedCode) ||
      normalizedName.includes("united states")
    ) {
      return "United States";
    }
    if (
      ["BE", "BEL", "BELGIUM"].includes(normalizedCode) ||
      normalizedName.includes("belgium")
    ) {
      return "Belgium";
    }
    if (
      ["US", "USA", "UNITED STATES"].includes(normalizedCode) ||
      normalizedName.includes("united states")
    ) {
      return "United States";
    }

    return "";
  };

  const applyGeocodedLocation = (
    nextAddress: string,
    position?: { lat: number; lng: number },
  ) => {
    if (typeof window === "undefined" || !window.google?.maps?.Geocoder) {
      toast.error(
        "Google Maps is not available yet. Please try again shortly.",
      );
      return;
    }

    const geocoder = new window.google.maps.Geocoder();
    const request = position
      ? { location: position }
      : { address: nextAddress };

    geocoder.geocode(request, (results, status) => {
      if (status !== window.google.maps.GeocoderStatus.OK || !results?.[0]) {
        toast.error(
          "We could not find that address. Please enter it manually or pick a location on the map.",
        );
        return;
      }

      const addressComponents = results[0].address_components || [];
      const countryComponent = addressComponents.find((component) =>
        component.types.includes("country"),
      );
      const localityComponent = addressComponents.find((component) =>
        component.types.includes("locality"),
      );
      const adminAreaComponent = addressComponents.find((component) =>
        component.types.includes("administrative_area_level_1"),
      );
      const cityComponent = localityComponent || adminAreaComponent;
      const resolvedCountry = normalizeCountryValue(
        countryComponent?.short_name,
        countryComponent?.long_name,
      );
      const resolvedCity = cityComponent?.long_name || "";

      if (resolvedCountry) {
        handleCountryChange(resolvedCountry);
      }

      if (resolvedCity) {
        setCity(resolvedCity);
      }

      setAddress(results[0].formatted_address || nextAddress);
      setLat(position?.lat ?? results[0].geometry.location.lat());
      setLng(position?.lng ?? results[0].geometry.location.lng());
    });
  };

  const handleAddressBlur = () => {
    if (!address.trim()) {
      return;
    }

    applyGeocodedLocation(address);
  };

  const handleAddressKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddressBlur();
    }
  };

  const handleLocationSelect = (
    nextAddress: string,
    position: { lat: number; lng: number },
  ) => {
    applyGeocodedLocation(nextAddress, position);
    setIsLocationPickerOpen(false);
  };

  const uploadImage = async (file: File) => {
    const { signedUrl, key } = await generateSignedUrlToUploadOn(
      file.name,
      file.type,
    );

    const uploadResponse = await fetch(signedUrl, {
      method: "PUT",
      headers: {
        "Content-Type": file.type,
      },
      body: file,
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      throw new Error(
        `Image upload failed: ${uploadResponse.status} ${errorText}`,
      );
    }

    return key;
  };
  const handleReferenceUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files || []);

    if (!files.length) return;

    const imageFiles = files.filter((file) => file.type.startsWith("image/"));

    if (imageFiles.length !== files.length) {
      toast.error("Only image files are allowed.");
    }

    const availableSlots =
      10 - existingReferences.length - referenceFiles.length;

    if (availableSlots <= 0) {
      toast.error("You can upload a maximum of 10 reference images.");
      return;
    }

    const filesToAdd = imageFiles.slice(0, availableSlots);

    if (imageFiles.length > availableSlots) {
      toast.error(
        `You can upload only ${availableSlots} more reference image${
          availableSlots > 1 ? "s" : ""
        }.`,
      );
    }

    setReferenceFiles((prev) => [...prev, ...filesToAdd]);

    // Allows selecting the same file again after removing it.
    event.target.value = "";
  };
  const removeReferenceFile = (index: number) => {
    setReferenceFiles((prev) =>
      prev.filter((_, fileIndex) => fileIndex !== index),
    );
  };
  const removeExistingReference = (index: number) => {
    setExistingReferences((prev) =>
      prev.filter((_, referenceIndex) => referenceIndex !== index),
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    // Stop the browser's native form submit (full page reload).
    event.preventDefault();

    // Fallback guard: reject any date/time entries that are in the past,
    // in case the browser's native `min` restriction was bypassed or unsupported.
    const now = new Date();
    const hasPastEntry = dates.some((entry) => {
      if (!entry.date) return false;
      const candidate = new Date(`${entry.date}T${entry.time || "00:00"}`);
      return candidate.getTime() < now.getTime();
    });

    if (!JOB_POST_USER_MODES.includes(userMode)) {
      toast.error("Please select what you are looking for.");
      return;
    }
    if (hasPastEntry) {
      toast.error("Please select a date and time that is not in the past.");
      return;
    }
    if (country === "Select" || city === "Select") {
      toast.error("Please select a country and city.");
      return;
    }

    if (lat === null || lng === null) {
      toast.error(
        "We couldn't find this address on the map. Click \"Use map\" next to the Address field and pick the job location.",
      );
      return;
    }

    const minExp = parseNumericValue(minExperience);
    const maxExp = parseNumericValue(maxExperience);

    if (minExp > maxExp) {
      toast.error("Min experience cannot be greater than max experience.");
      return;
    }

    // Empty age / height = no limit
    const optionalNumber = (value: string) =>
      value.trim() ? parseNumericValue(value) : null;
    const ageMin = optionalNumber(minAge);
    const ageMax = optionalNumber(maxAge);
    const heightMin = optionalNumber(minHeight);
    const heightMax = optionalNumber(maxHeight);

    if (isModelJob) {
      if (niches.length === 0) {
        toast.error("Please select at least one niche.");
        return;
      }
      if (ageMin !== null && ageMax !== null && ageMin > ageMax) {
        toast.error("Min age cannot be greater than max age.");
        return;
      }
      if (heightMin !== null && heightMax !== null && heightMin > heightMax) {
        toast.error("Min height cannot be greater than max height.");
        return;
      }
    }

    const selectedStyles = STYLE_OPTIONS.filter(({ key }) => style[key]);
    if (roleFields && selectedStyles.length === 0) {
      toast.error("Please select at least one style.");
      return;
    }

    const pictures = parseNumericValue(numberOfPictures);
    if (
      roleFields &&
      wantsPictures &&
      (!numberOfPictures.trim() || pictures < 0 || pictures > MAX_PICTURES)
    ) {
      toast.error(`Please enter how many pictures (0-${MAX_PICTURES}).`);
      return;
    }

    if (existingReferences.length + referenceFiles.length === 0) {
      toast.error("Please keep at least one reference image.");
      return;
    }

    let imageKey: string | null = null;

    if (imageFile) {
      try {
        setIsUploading(true);
        imageKey = await uploadImage(imageFile);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Image upload failed",
        );
        return;
      } finally {
        setIsUploading(false);
      }
    }
    let uploadReference: string[] = existingReferences;

    if (referenceFiles.length > 0) {
      try {
        setIsUploading(true);

        uploadReference = [
          ...existingReferences,
          ...(await Promise.all(
            referenceFiles.map((file) => uploadImage(file)),
          )),
        ];
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Reference image upload failed",
        );
        return;
      } finally {
        setIsUploading(false);
      }
    }

    const schedule = dates
      .filter((entry) => entry.date) // drop empty rows
      .map((entry) => ({
        date: entry.date,
        time: entry.time,
      }));

    // Plain JSON object — sent as application/json, never FormData.
    const payload = {
      ...(isEditMode && { id: editId }),
      en: {
        title,
        description,
        companyName,
        location: address,
        city,
        country,
        // Gender only applies to model jobs
        gender: isModelJob ? gender.toUpperCase() : "",
      },
      // Model jobs only; null = no limit (also clears an old limit on edit)
      minAge: isModelJob ? ageMin : null,
      maxAge: isModelJob ? ageMax : null,
      minHeightInCm: isModelJob ? heightMin : null,
      maxHeightInCm: isModelJob ? heightMax : null,
      // Keeps the saved image when editing without picking a new one
      image: imageKey ?? existingImage,
      // Only paid jobs have an amount
      pay: compensationType === "PAID" ? parseNumericValue(amount) : 0,
      currency: currency.toLowerCase(),
      countryCode: COUNTRY_CODE_MAP[country],
      userMode,
      compensationType,
      travelCovered,
      city,
      lat,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      lng,
      time: dates[0]?.time || "",
      schedule,
      uploadReference,
      additionalNotes,
      minExperience: minExp,
      maxExperience: maxExp,
      // Model jobs: the niches. Other roles: their style labels, as the app
      // saves them (the backend joins a list as "Fashion,Beauty")
      niche: isModelJob
        ? niches
        : selectedStyles.map(({ label }) => label),
      // Every key is sent so an edit that changes the role clears the old
      // role's choices (the backend keeps keys that are left out)
      style: pickFlags(STYLE_OPTIONS, roleFields ? style : null),
      equipmentRequired: roleFields
        ? pickFlags(roleFields.equipment, equipmentRequired)
        : {},
      deliverables: roleFields
        ? pickFlags(roleFields.deliverables, deliverables)
        : {},
      // The amount only when "How many pictures" is checked
      numberOfPictures:
        roleFields && wantsPictures ? Math.round(pictures) : null,
      wardrobeRequired: Boolean(roleFields?.wardrobe && wardrobeRequired),
      accessoriesRequired: Boolean(roleFields?.wardrobe && accessoriesRequired),
    };

    const requestOptions = {
      onSuccess: () => {
        toast.success("Job Created Successfully");
        router.replace(jobsPath);
      },
      onError: (err) => {
        if (axios.isAxiosError(err)) {
          toast.error(err.response?.data?.message);
        }
      },
    };

    if (isEditMode) {
      try {
        await updateJob(payload);
        toast.success("Job Updated Successfully");
        router.replace(jobsPath);
      } catch (err) {
        if (axios.isAxiosError(err)) {
          toast.error(err.response?.data?.message);
        }
      }
    } else {
      createJob(payload, requestOptions);
    }
  };

  const isBusy = isCreating || isUpdating || isUploading;

  return (
    <>
      {isEditMode && !isJobError && loadedJobId !== String(editId) ? (
        <Loader />
      ) : (
        <>
          <form
            className="w-full max-w-none space-y-3 text-stone-100"
            onSubmit={handleSubmit}
          >
            <section className={sectionClass}>
              <SelectField
                label="What Are You Looking For ?"
                value={userMode}
                onChange={handleUserModeChange}
                options={[
                  // Shown when an older job's role is no longer offered
                  ...(userMode ? [] : [{ label: "SELECT", value: "" }]),
                  ...JOB_USER_MODE_OPTIONS.filter((option) =>
                    JOB_POST_USER_MODES.includes(option.value),
                  ).map((option) => ({
                    ...option,
                    label: option.label.toUpperCase(),
                  })),
                ]}
              />
              {ROLE_HINTS[userMode] && (
                <p className="mt-2 text-[11px] font-normal text-stone-400">
                  {ROLE_HINTS[userMode]}
                </p>
              )}
            </section>

            <Section title="Job Details">
              <div className="grid grid-cols-1 gap-2 md:grid-cols-[2fr_1.1fr]">
                <TextInput
                  label="Title"
                  placeholder="Title"
                  value={title}
                  onChange={setTitle}
                />

                <Field label="Upload Image">
                  <label
                    className={`${controlClass} flex cursor-pointer items-center justify-between`}
                  >
                    <span
                      className={`truncate ${
                        imageFile || existingImage
                          ? "text-stone-200"
                          : "text-stone-500"
                      }`}
                      title={imageFile?.name ?? existingImage ?? undefined}
                    >
                      {imageFile
                        ? imageFile.name
                        : existingImage
                          ? // Saved value is an S3 key/URL; show just the file name
                            decodeURIComponent(
                              existingImage.split("?")[0].split("/").pop() ||
                                existingImage,
                            )
                          : "Browse"}
                    </span>
                    <Paperclip className="h-3.5 w-3.5 text-stone-500" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        setImageFile(e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </Field>
              </div>

              <Field label="Description" className="mt-2">
                <textarea
                  placeholder="Model"
                  rows={5}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-24 w-full resize-none rounded border border-stone-700 bg-transparent px-3 py-3 text-[10px] font-normal text-stone-200 outline-none transition-colors placeholder:text-stone-500 focus:border-rose-500"
                />
              </Field>

              <TextInput
                label="Name of Company"
                placeholder="Company Name"
                value={companyName}
                onChange={setCompanyName}
                className="mt-2"
              />
              <div className="mt-3">
                <Checkbox
                  label="Travel Covered"
                  checked={travelCovered}
                  onChange={setTravelCovered}
                />
              </div>
            </Section>

            <Section title="Schedule & Location">
              <div className="space-y-2">
                {dates.map((entry, i) => {
                  const isToday = entry.date === todayISO;
                  const timeMin = isToday ? getCurrentTimeHHMM() : undefined;

                  return (
                    <div
                      key={i}
                      className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto] md:items-end"
                    >
                      <TextInput
                        label={i === 0 ? "Date" : `Date ${i + 1}`}
                        placeholder="Enter Date"
                        type="date"
                        value={entry.date}
                        onChange={(value) => updateDate(i, value)}
                        icon={<Calendar className="h-3.5 w-3.5" />}
                        min={todayISO}
                      />
                      <TextInput
                        label={i === 0 ? "Time" : `Time ${i + 1}`}
                        placeholder="Select"
                        type="time"
                        value={entry.time}
                        onChange={(value) => updateTime(i, value)}
                        icon={<Clock3 className="h-3.5 w-3.5" />}
                        min={timeMin}
                      />
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => removeDateRow(i)}
                          className="mb-[2px] inline-flex h-9 items-center justify-center rounded border border-stone-700 px-2 text-stone-400 hover:border-rose-500 hover:text-white"
                          aria-label={`Remove Date ${i + 1}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={addDateRow}
                  className="mb-[2px] inline-flex h-9 items-center gap-1 rounded border border-stone-700 px-3 text-[10px] font-medium text-stone-300 hover:border-rose-500 hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  Add another day
                </button>
              </div>

              <div className="mt-2">
                <label className="mb-2 block text-sm font-medium leading-none text-stone-200">
                  Address
                </label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="w-full">
                    <input
                      type="text"
                      placeholder="Enter Address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      onBlur={handleAddressBlur}
                      onKeyDown={handleAddressKeyDown}
                      className={`${controlClass} w-full`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsLocationPickerOpen(true)}
                    className="h-9 rounded border border-stone-700 px-3 text-[10px] font-medium text-stone-300 transition-colors hover:border-rose-500 hover:text-white"
                  >
                    Use map
                  </button>
                </div>
                {lat !== null && lng !== null && (
                  <p className="mt-2 text-[11px] text-stone-400">
                    Coordinates captured: {lat.toFixed(4)}, {lng.toFixed(4)}
                  </p>
                )}
              </div>

              <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                <SelectField
                  label="Country"
                  value={country}
                  onChange={handleCountryChange}
                  options={[
                    "Select",
                    "Netherlands",
                    "Belgium",
                    "France",
                    "Spain",
                    "United Kingdom",
                    "United States",
                  ]}
                />
                <SelectField
                  label="City"
                  value={city}
                  onChange={setCity}
                  options={cityOptions}
                />
              </div>
            </Section>

            <Section title="Compensation">
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <SelectField
                  label="Type"
                  value={compensationType}
                  onChange={setCompensationType}
                  options={JOB_COMPENSATION_OPTIONS}
                />
                {/* Currency and amount only apply to paid jobs */}
                {compensationType === "PAID" && (
                  <>
                    <SelectField
                      label="Currency"
                      value={currency}
                      onChange={setCurrency}
                      options={["GBP", "EUR", "USD"]}
                    />
                    <TextInput
                      label={isModelJob ? "Budget per model" : "Budget"}
                      placeholder="350"
                      value={amount}
                      onChange={(value) => setAmount(toNumberText(value))}
                    />
                  </>
                )}
              </div>
            </Section>

            <Section title="Experience">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <TextInput
                  label="Min Experience (years)"
                  placeholder="1"
                  type="number"
                  min="0"
                  value={minExperience}
                  onChange={setMinExperience}
                />
                <TextInput
                  label="Max Experience (years)"
                  placeholder="5"
                  type="number"
                  min="0"
                  value={maxExperience}
                  onChange={setMaxExperience}
                />
              </div>
            </Section>

            {/* MODEL: who can apply */}
            {isModelJob && (
              <Section title="Model Requirements">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  <SelectField
                    label="Gender"
                    value={gender}
                    onChange={setGender}
                    options={["Male", "Female", "Any"]}
                  />
                  <TextInput
                    label="Min age"
                    placeholder="No limit"
                    required={false}
                    value={minAge}
                    onChange={(value) => setMinAge(toNumberText(value))}
                  />
                  <TextInput
                    label="Max age"
                    placeholder="No limit"
                    required={false}
                    value={maxAge}
                    onChange={(value) => setMaxAge(toNumberText(value))}
                  />
                  <TextInput
                    label="Min height (cm)"
                    placeholder="No limit"
                    required={false}
                    value={minHeight}
                    onChange={(value) => setMinHeight(toNumberText(value))}
                  />
                  <TextInput
                    label="Max height (cm)"
                    placeholder="No limit"
                    required={false}
                    value={maxHeight}
                    onChange={(value) => setMaxHeight(toNumberText(value))}
                  />
                </div>
                <p className="mt-2 text-[10px] text-stone-500">
                  Leave age or height empty for no limit. Models outside a
                  limit can&apos;t see or apply to the job.
                </p>

                <div className="mt-3">
                  <span className={labelClass}>Niche</span>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {NICHE_OPTIONS.map((option) => (
                      <Checkbox
                        key={option}
                        label={option}
                        checked={niches.includes(option)}
                        onChange={(checked) => toggleNiche(option, checked)}
                      />
                    ))}
                  </div>
                </div>
              </Section>
            )}

            {/* PHOTOGRAPHER / STYLIST: style, equipment, deliverables */}
            {roleFields && (
              <>
                <Section title="Style">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {STYLE_OPTIONS.map(({ key, label }) => (
                      <Checkbox
                        key={key}
                        label={label}
                        checked={Boolean(style[key])}
                        onChange={(checked) =>
                          setStyle((prev) => ({ ...prev, [key]: checked }))
                        }
                      />
                    ))}
                  </div>
                </Section>

                <Section title="Equipment & Deliverables">
                  <span className={labelClass}>Equipment Required</span>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {roleFields.equipment.map(({ key, label }) => (
                      <Checkbox
                        key={key}
                        label={label}
                        checked={Boolean(equipmentRequired[key])}
                        onChange={(checked) =>
                          setEquipmentRequired((prev) => ({
                            ...prev,
                            [key]: checked,
                          }))
                        }
                      />
                    ))}
                  </div>

                  <span className={`${labelClass} mt-4`}>Deliverables</span>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {roleFields.deliverables.map(({ key, label }) => (
                      <Checkbox
                        key={key}
                        label={label}
                        checked={Boolean(deliverables[key])}
                        onChange={(checked) => {
                          setDeliverables((prev) => ({
                            ...prev,
                            [key]: checked,
                          }));
                          if (key === PICTURES_DELIVERABLE) {
                            setNumberOfPictures(checked ? "10" : "");
                          }
                        }}
                      />
                    ))}
                  </div>

                  {wantsPictures && (
                    <div className="mt-3 max-w-xs">
                      <TextInput
                        label={`Number of pictures (0-${MAX_PICTURES})`}
                        placeholder="10"
                        type="number"
                        min="0"
                        max={String(MAX_PICTURES)}
                        value={numberOfPictures}
                        onChange={setNumberOfPictures}
                      />
                    </div>
                  )}

                  {roleFields.wardrobe && (
                    <>
                      <span className={`${labelClass} mt-4`}>
                        Requirements
                      </span>
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        <Checkbox
                          label="Wardrobe Required"
                          checked={wardrobeRequired}
                          onChange={setWardrobeRequired}
                        />
                        <Checkbox
                          label="Accessories Required"
                          checked={accessoriesRequired}
                          onChange={setAccessoriesRequired}
                        />
                      </div>
                    </>
                  )}
                </Section>
              </>
            )}

            <Section title="Upload References">
              <div className="space-y-3">
                <label
                  className={`${controlClass} flex cursor-pointer items-center justify-between`}
                >
                  <span className="text-stone-500">
                    {existingReferences.length + referenceFiles.length > 0
                      ? `${existingReferences.length + referenceFiles.length}/10 images selected`
                      : "Upload reference images"}
                  </span>

                  <Paperclip className="h-3.5 w-3.5 text-stone-500" />

                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleReferenceUpload}
                    disabled={
                      existingReferences.length + referenceFiles.length >= 10
                    }
                  />
                </label>

                {existingReferences.length + referenceFiles.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                    {existingReferences.map((reference, index) => (
                      <div
                        key={`existing-reference-${reference}-${index}`}
                        className="group relative overflow-hidden rounded border border-stone-700"
                      >
                        <img
                          src={referencePreviewUrls[index]}
                          alt={`Existing reference ${index + 1}`}
                          onClick={() => setPreviewIndex(index)}
                          className="h-24 w-full cursor-zoom-in object-cover transition-opacity hover:opacity-80"
                        />
                        <button
                          type="button"
                          onClick={() => removeExistingReference(index)}
                          className="absolute right-1 top-1 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-rose-500 text-white shadow-md transition-colors hover:bg-rose-600"
                          aria-label={`Remove existing reference ${index + 1}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <div className="absolute bottom-0 left-0 right-0 truncate bg-black/60 px-1.5 py-1 text-[9px] text-white">
                          Existing image
                        </div>
                      </div>
                    ))}

                    {referenceFiles.map((file, index) => (
                      <div
                        key={`${file.name}-${index}`}
                        className="group relative overflow-hidden rounded border border-stone-700"
                      >
                        <img
                          src={referenceFileUrls[index]}
                          alt={`Reference ${index + 1}`}
                          onClick={() =>
                            setPreviewIndex(existingReferences.length + index)
                          }
                          className="h-24 w-full cursor-zoom-in object-cover transition-opacity hover:opacity-80"
                        />

                        <button
                          type="button"
                          onClick={() => removeReferenceFile(index)}
                          className="absolute right-1 top-1 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-rose-500 text-white shadow-md transition-colors hover:bg-rose-600"
                          aria-label={`Remove reference ${index + 1}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>

                        <div className="absolute bottom-0 left-0 right-0 truncate bg-black/60 px-1.5 py-1 text-[9px] text-white">
                          {file.name}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[10px] text-stone-500">
                  You can upload up to 10 reference images.
                </p>

                <ImageLightbox
                  images={referencePreviewUrls}
                  index={previewIndex}
                  onClose={() => setPreviewIndex(null)}
                  onIndexChange={setPreviewIndex}
                />
              </div>
            </Section>
            <Section title="Additional Notes">
              {/* <Field label="Additional Notes"> */}
                <textarea
                  placeholder="Bring your own makeup kit and two casual outfits."
                  rows={5}
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  className="min-h-24 w-full resize-none rounded border border-stone-700 bg-transparent px-3 py-3 text-[10px] font-normal text-stone-200 outline-none transition-colors placeholder:text-stone-500 focus:border-rose-500"
                />
              {/* </Field> */}
            </Section>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-[260px_1fr]">
              <button
                type="button"
                onClick={() => router.back()}
                className="h-11 rounded-md border border-stone-500 text-xs font-medium text-stone-200 transition-colors hover:border-stone-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-rose-500 text-sm font-medium text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isBusy && <ButtonSpinner />}
                {isUploading
                  ? "Uploading..."
                  : isCreating || isUpdating
                    ? isEditMode
                      ? "Updating..."
                      : "Posting..."
                    : isEditMode
                      ? "Update Job"
                      : "Post Job"}
              </button>
            </div>
          </form>

          <LocationPickerModal
            isOpen={isLocationPickerOpen}
            onClose={() => setIsLocationPickerOpen(false)}
            onSelectLocation={handleLocationSelect}
            initialCenter={
              lat !== null && lng !== null ? { lat, lng } : undefined
            }
          />
        </>
      )}
    </>
  );
};

export default PostJobPage;