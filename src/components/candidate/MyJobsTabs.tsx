import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/context/LanguageContext";
import { listApplicationPage } from "@/services/candidateApplications";
import { getSavedJobCount } from "@/services/savedJobs";
import { getRecentlyViewedCount } from "@/services/recentlyViewed";

export type MyJobsTabId = "applied" | "saved" | "recent";

const TAB_LINKS = {
  applied: "/can/applied",
  saved: "/can/saved",
  recent: "/can/recent",
} as const;

/**
 * One collection switcher for the candidate's applied, saved and recently
 * viewed jobs. Counts are the whole collection, not the current search scope,
 * so the tab stays stable while the list below is filtered.
 */
export function MyJobsTabs({ active }: { active: MyJobsTabId }) {
  const { locale } = useLanguage();
  const en = locale === "en";

  const applied = useQuery({
    queryKey: ["candidate-application-total"],
    queryFn: ({ signal }) => listApplicationPage({ size: 1, signal }),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const saved = useQuery({
    queryKey: ["candidate-saved-jobs-count"],
    queryFn: ({ signal }) => getSavedJobCount(signal),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const recent = useQuery({
    queryKey: ["candidate-recently-viewed-count"],
    queryFn: ({ signal }) => getRecentlyViewedCount(signal),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const tabs: { id: MyJobsTabId; label: string; count: number | undefined }[] = [
    { id: "applied", label: en ? "Applied" : "Đã ứng tuyển", count: applied.data?.totalElements },
    { id: "saved", label: en ? "Saved" : "Đã lưu", count: saved.data },
    {
      id: "recent",
      label: en ? "Recently viewed" : "Đã xem gần đây",
      count: recent.data,
    },
  ];

  return (
    <nav className="my-jobs-tabs" aria-label={en ? "Job collections" : "Nhóm việc làm"}>
      {tabs.map((tab) => {
        const current = tab.id === active;
        return (
          <Link
            key={tab.id}
            to={TAB_LINKS[tab.id]}
            className="my-jobs-tab"
            aria-current={current ? "page" : undefined}
            aria-label={tab.count === undefined ? tab.label : `${tab.label} (${tab.count})`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined ? (
              <span className="my-jobs-tab__count">{tab.count}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
