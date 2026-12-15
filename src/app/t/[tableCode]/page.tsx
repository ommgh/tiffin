import { Suspense } from "react";

import { CheckIn } from "@/components/play/check-in";
import { Skeleton } from "@/components/play/ui";

export const metadata = { title: "Your table" };

export default function TablePage({ params }: PageProps<"/t/[tableCode]">) {
  return (
    <Suspense fallback={<main className="tf-page"><Skeleton className="mt-16 h-80" /></main>}>
      {params.then(({ tableCode }) => (
        <CheckIn code={tableCode} />
      ))}
    </Suspense>
  );
}
