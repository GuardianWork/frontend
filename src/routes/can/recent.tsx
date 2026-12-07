import { createFileRoute } from "@tanstack/react-router";
import { JobCollectionView } from "@/components/candidate/JobCollectionView";

export const Route = createFileRoute("/can/recent")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Đã xem gần đây — GuardianWork" },
      {
        name: "description",
        content: "Những tin tuyển dụng bạn mở gần nhất trong không gian ứng viên GuardianWork.",
      },
    ],
  }),
  component: RecentlyViewedPage,
});

function RecentlyViewedPage() {
  return <JobCollectionView kind="recent" />;
}
