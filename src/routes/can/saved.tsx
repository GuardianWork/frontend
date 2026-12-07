import { createFileRoute } from "@tanstack/react-router";
import { JobCollectionView } from "@/components/candidate/JobCollectionView";

export const Route = createFileRoute("/can/saved")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Việc đã lưu — GuardianWork" },
      {
        name: "description",
        content: "Các tin tuyển dụng bạn đã lưu trên GuardianWork để xem lại sau.",
      },
    ],
  }),
  component: SavedJobsPage,
});

function SavedJobsPage() {
  return <JobCollectionView kind="saved" />;
}
