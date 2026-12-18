import type { Metadata } from "next";
import { Suspense } from "react";

import { ConsoleAuth } from "@/components/console/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <Suspense>
      <ConsoleAuth mode="login" />
    </Suspense>
  );
}
