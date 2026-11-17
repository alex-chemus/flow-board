"use client";

import { useEffect } from "react";
import ErrorPage from "@/components/error-page";

export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorPage digest={error.digest} onRetry={retry} />;
}
