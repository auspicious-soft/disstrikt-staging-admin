import { axiosInstance } from "@/lib/axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ADMIN_URLS } from "@/constants/apiUrls";
import { usePanel } from "@/app/components/PanelContext";

interface GetCelebrationCruiseParams {
  page: number;
  limit: number;
  search?: string;
  activeFilter?: string;
  country?: string;
}
interface GetStudiosParams {
  page: number;
  limit: number;
  debouncedSearch:string;
}
interface GetActivitiesParams {
  page: number;
  limit: number;
  type: string;
  country: string;
  search?: string;
  activity:string;
}
interface GetActivityByIdParams {
  slotId: string;
  type?: string;
}
interface ReviewActivityPayload {
  slotId: string;
  attended: "yes" | "no";
  rating: number;
  images: string[];
  comments: string;
}
interface CancelActivityPayload {
  slotId: string;
  comments: string;
}
interface CreateStudioPayload {
  timeZone: string;
  name: string;
  location: string;
  city: string;
  country: string;
  slots: {
    date: string;
    startTime: string;
    endTime: string;
    slot: number;
  }[];
}
export const CreateEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await axiosInstance.post(
        "/admin/celebration-cruise",
        payload,
      );

      return data;
    },
    // The list is cached for a minute; drop it so the new event shows right away
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["celebrationCruise"] });
    },
  });
};
export const useGetEmployeesRoles = () => {
  return useQuery({
    queryKey: ["employeesRoles"],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/admin/employee/roles");
      return data?.data ?? data;
    },
  });
};

// Save a role's module access (Manage Roles)
export const useUpdateEmployeeRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      roleId,
      permissions,
    }: {
      roleId: string;
      permissions: Record<string, boolean>;
    }) => {
      const { data } = await axiosInstance.put(
        `/admin/employee/roles/${roleId}`,
        permissions,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employeesRoles"] });
      queryClient.invalidateQueries({ queryKey: ["myPermissions"] });
    },
  });
};

export const useCreateEmployee = () => {
  return useMutation({
    mutationFn: async (paylaod: any) => {
      const { data } = await axiosInstance.post("/admin/employee", paylaod);

      return data;
    },
  });
};

export const useGetEmployees = ({
  page,
  limit,
  search,
}: {
  page: number;
  limit: number;
  search: string;
}) => {
  return useQuery({
    queryKey: ["employees", page, limit, search],
    queryFn: async () => {
      const { data } = await axiosInstance.get(
        `/admin/employee?page=${page}&limit=${limit}&search=${search}`,
      );
      return data?.data ?? data;
    },
  });
};
// What deleting a staff account changes (counts for each warning), whether
// it's allowed, and the agents its models can move to
export const useGetEmployeeDeletePreview = (id?: string) => {
  return useQuery({
    queryKey: ["employeeDeletePreview", id],
    queryFn: async () => {
      const { data } = await axiosInstance.get(`/admin/employee/${id}/delete-preview`);
      return data?.data ?? data;
    },
    enabled: Boolean(id),
    // Counts must be current each time the modal opens
    staleTime: 0,
    gcTime: 0,
  });
};

// Deletes a staff account, optionally moving its models to another agent;
// the list refreshes afterwards
export const useDeleteEmployee = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reassignTo }: { id: string; reassignTo?: string }) => {
      const { data } = await axiosInstance.delete(`/admin/employee/${id}`, {
        params: reassignTo ? { reassignTo } : undefined,
      });
      return data;
    },
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.removeQueries({ queryKey: ["employeById", id] });
    },
  });
};

export const useGetEmployeesById = (id: any) => {
  return useQuery({
    queryKey: ["employeById", id],
    queryFn: async () => {
      const { data } = await axiosInstance.get(`/admin/employee/${id}`);
      return data?.data ?? data;
    },
    enabled: Boolean(id),
  });
};

export const useGetSubscriptions = () => {
  return useQuery({
    queryKey: ["subscriptions"],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/admin/price-plan");
      return data?.data ?? data;
    },
  });
};

export const useUpdateSubscriptions = () => {
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await axiosInstance.put(
        "/admin/price-plan",
        payload,
      );

      return data;
    },
  });
};

export const useUpdateEmployeeById = (id: any) => {
  return useMutation({
    mutationFn: async (paylaod: any) => {
      const { data } = await axiosInstance.put(
        `/admin/employee/${id}`,
        paylaod,
      );

      return data;
    },
  });
};
export const useGetCelebrationCruise = ({
  page,
  limit,
  search = "",
  activeFilter = "",
  country = "",
}: GetCelebrationCruiseParams) => {
  return useQuery({
    queryKey: ["celebrationCruise", page, limit, search, activeFilter, country],
    queryFn: async () => {
      const { data } = await axiosInstance.get(
        `/admin/celebration-cruise?page=${page}&limit=${limit}&search=${search}&country=${country}&status=${activeFilter}`,
      );

      return data.data;
    },
  });
};
export const useGetActivities = ({
  page,
  limit,
  type,
  country,
  search,
  activity,
}: GetActivitiesParams) => {
  return useQuery({
    queryKey: ["activities", page, limit, type, country, search,activity],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/admin/activities", {
        params: { type, page, limit, country, search,activity },
      });

      return data.data;
    },
  });
};

export const useGetActivityById = ({
  slotId,
  type,
}: GetActivityByIdParams) => {
  return useQuery({
    queryKey: ["activityById", slotId, type],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/admin/activitiesById", {
        params: { slotId, ...(type ? { type } : {}) },
      });

      return data?.data ?? data;
    },
    enabled: Boolean(slotId),
  });
};

export const useReviewActivity = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ReviewActivityPayload) => {
      const { data } = await axiosInstance.post(
        "admin/activitiesById",
        payload,
      );

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["activities"],
      });
    },
  });
};

export const useCancelActivity = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CancelActivityPayload) => {
      const { data } = await axiosInstance.put(
        "admin/activitiesById",
        payload,
      );

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["activities"],
      });
    },
  });
};

export const useGetCelebrationCruiseById = (id: any) => {
  return useQuery({
    queryKey: ["celebrationCruiseById", id],
    queryFn: async () => {
      const { data } = await axiosInstance.get(
        `/admin/celebration-cruise/${id}`,
      );
      return data.data;
    },
    enabled: !!id,
  });
};

export const useUpdateCelebrationCruise = (id: any) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await axiosInstance.put(
        `/admin/celebration-cruise/${id}`,
        payload,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["celebrationCruise"] });
      queryClient.invalidateQueries({ queryKey: ["celebrationCruiseById", id] });
    },
  });
};

export const useDeleteCelebrationCruise = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await axiosInstance.delete(
        `/admin/celebration-cruise/${id}`,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["celebrationCruise"] });
    },
  });
};

export const useGetCelebrationCruiseTickets = ({
  id,
  page,
  limit,
  search = "",
}: {
  id: any;
  page: number;
  limit: number;
  search?: string;
}) => {
  return useQuery({
    queryKey: ["celebrationCruiseTickets", id, page, limit, search],
    queryFn: async () => {
      const { data } = await axiosInstance.get(
        `/admin/celebration-cruise/${id}/tickets`,
        { params: { page, limit, search } },
      );
      return data.data;
    },
    enabled: !!id,
  });
};
// Posts a job: /admin/jobs, or /agent/job-junction from the agent panel
export const CreateJobAdmin = () => {
  const { jobsWriteApi } = usePanel();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await axiosInstance.post(jobsWriteApi, payload);
      return data;
    },
  });
};
// Admin: /admin/jobs. Agent: /agent/job-junction (applicant counts are the
// agent's models only; applied=true keeps jobs one of them applied to)
export const useGetJobJunction = ({
  page,
  limit,
  search,
  country,
  postedBy,
  status,
  role,
  applied = false,
  mine = false,
}: {
  page: number;
  limit: number;
  search: string;
  country: string;
  postedBy: string;
  status: string;
  role: string;
  applied?: boolean;
  // Agent panel: only jobs the agent posted
  mine?: boolean;
}) => {
  const { jobsApi } = usePanel();
  return useQuery({
    queryKey: ["getjobJunction", jobsApi, search, postedBy, status, role, country, applied, mine, page, limit],
    queryFn: async () => {
      const { data } = await axiosInstance.get(jobsApi, {
        params: {
          page,
          limit,
          ...(search ? { search } : {}),
          ...(postedBy ? { postedBy } : {}),
          ...(status ? { status } : {}),
          ...(role ? { role } : {}),
          ...(country ? { country } : {}),
          ...(applied ? { applied: true } : {}),
          ...(mine ? { mine: true } : {}),
        },
      });
      return data;
    },
    placeholderData: (previous) => previous,
  });
};
// Job detail with `appliedJobs`, per-status `counts` and `pagination`
export const useGetJobById = ({
  id,
  status,
  page,
  limit,
}: {
  id?: string | string[];
  status: string;
  page: number;
  limit: number;
}) => {
  const { jobByIdApi } = usePanel();
  return useQuery({
    queryKey: ["getjobById", jobByIdApi, id, status, page, limit],
    queryFn: async () => {
      const { data } = await axiosInstance.get(`${jobByIdApi}/${id}`, {
        params: { status, page, limit },
      });
      return data;
    },
    enabled: !!id,
    placeholderData: (previous) => previous,
  });
};
// Shortlist (SELECTED), accept or reject one application; notifies the applicant.
// The id is the application's _id, not the job's.
export const useUpdateJobApplicantStatus = () => {
  const queryClient = useQueryClient();
  // Agents: only applicants on jobs they posted
  const { applicantStatusApi } = usePanel();
  return useMutation({
    mutationFn: async ({
      appliedJobId,
      status,
    }: {
      appliedJobId: string;
      status: "SELECTED" | "ACCEPTED" | "REJECTED";
    }) => {
      const { data } = await axiosInstance.put(
        `${applicantStatusApi}/${appliedJobId}`,
        { status },
      );
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["getjobById"] });
      void queryClient.invalidateQueries({ queryKey: ["getjobJunction"] });
    },
  });
};
// Downloads the job's applicants as CSV (admin only)
export const useDownloadJobCSV = () => {
  return useMutation({
    mutationFn: async ({ id, title }: { id: string; title?: string }) => {
      const { data } = await axiosInstance.get(
        `/admin/jobDataCSV/${id}`,
        { responseType: "blob" },
      );
      const url = URL.createObjectURL(new Blob([data], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `job_${(title || id).replace(/[^\w-]+/g, "_")}_applications.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
  });
};
export const useUpdateJobAdmin = () => {
  const queryClient = useQueryClient();
  const { jobsWriteApi } = usePanel();

  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await axiosInstance.put(jobsWriteApi, payload);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["getjobById"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["getjobJunction"],
      });
    },
  });

};
export const useCompleteJobById = (id: string) => {
  const { jobsWriteApi } = usePanel();
  return useMutation({
    mutationFn: async () => {
      const { data } = await axiosInstance.patch(
        `${jobsWriteApi}/${id}/complete`
      );

      return data;
    },
  });
};

export const useRemoveJobById = (id: string) => {
  const { jobsWriteApi } = usePanel();
  return useMutation({
    mutationFn: async () => {
      const { data } = await axiosInstance.patch(
        `${jobsWriteApi}/${id}/remove`
      );

      return data;
    },
  });
};
export const useGetAllStudios = ({
  page,
  limit,
  debouncedSearch,
}: GetStudiosParams) => {
  return useQuery({
    queryKey: ["studio", page, limit,debouncedSearch],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/admin/studio", {
        params: {
          page,
          limit,
          search:debouncedSearch
        },
      });

      return data;
    },
    placeholderData: (previousData) => previousData,
  });
};

export const useGetPlatformInfo = () => {
  return useQuery({
    queryKey: ["platform-info"],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/admin/get-platform-info");
      return data?.data ?? data;
    },
  });
};

export const useSavePrivacyPolicy = () => {
  return useMutation({
    mutationFn: async (payload: unknown) => {
      const { data } = await axiosInstance.post(
        "/admin/privacy-policy",
        payload,
      );

      return data;
    },
  });
};

export const useSaveTermsAndCondition = () => {
  return useMutation({
    mutationFn: async (payload: unknown) => {
      const { data } = await axiosInstance.post(
        "/admin/terms-and-conditions",
        payload,
      );

      return data;
    },
  });
};

export const useSaveSupportInfo = () => {
  return useMutation({
    mutationFn: async (payload: unknown) => {
      const { data } = await axiosInstance.post(
        "/admin/contact-us",
        payload,
      );

      return data;
    },
  });
};

export type MaintenanceSettings = {
  enabled: boolean;
  usersCreatedBefore: string;
  updatedAt: string | null;
};

// App maintenance: accounts created before the date can't sign in while on
export const useGetMaintenance = () => {
  return useQuery({
    queryKey: ["maintenance"],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/admin/maintenance");
      return (data?.data ?? data) as MaintenanceSettings;
    },
  });
};

export const useSaveMaintenance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { enabled: boolean; usersCreatedBefore: string }) => {
      const { data } = await axiosInstance.post("/admin/maintenance", payload);
      return data;
    },
    onSuccess: (response: any) => {
      if (response?.data) queryClient.setQueryData(["maintenance"], response.data);
    },
  });
};

export const useDeleteStudioById = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await axiosInstance.delete(
        `${"/admin/studio"}?id=${id}`
      );

      return data;
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["studio"],
      });
    },
  });
};
export const useCreateStudio = () => {
   const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateStudioPayload) => {
      const { data } = await axiosInstance.post(
        "/admin/studio",
        payload
      );

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["studio"],
      });
    },
  });
};
export const useGetStudioFeatures = () => {
  return useQuery({
    queryKey: ["studio-features"],
    queryFn: async () => {
      const { data } = await axiosInstance.get(
        "/admin/shootFeatures"
      );

      return data;
    },
  });
};
export const useUpdateStudioFeatures = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await axiosInstance.post(
        "/admin/shootFeatures",
        payload
      );

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["studio-features"],
      });
    },
  });
};
export const useGetStudioByID = (id?: string) => {
  return useQuery({
    queryKey: ["studio-by-id", id],
    queryFn: async () => {
      const { data } = await axiosInstance.get(
        `/admin/studioById?id=${id}`  
      );
      return data;
    },
    enabled: !!id,
  });
};
export const useUpdateStudio = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await axiosInstance.post(
        "/admin/studio" ,
        payload
      );
      return data;
    },
    onSuccess: (_data, variables: any) => {
      queryClient.invalidateQueries({ queryKey: ["studios"] });
      queryClient.invalidateQueries({
        queryKey: ["studio-by-id", variables?.id],
      });
    },
  });
};
export const useDeleteBookingDate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bookingId: string) => {
      const { data } = await axiosInstance.delete(
        `/admin/studioById?id=${bookingId}`
      );
      return data;
    },
  });
};