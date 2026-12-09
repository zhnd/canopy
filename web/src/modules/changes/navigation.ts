"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { useUrl } from "@/lib/url";

/** The changed file under review in the Changes view (`change`); null means the first one. */
export function useReviewedPath() {
  return useSearchParams().get("change");
}

/** Review another changed file; stepping through a review is not history. */
export function useReview() {
  const router = useRouter();
  const url = useUrl();
  return useCallback((path: string) => router.replace(url({ change: path }), { scroll: false }), [router, url]);
}
