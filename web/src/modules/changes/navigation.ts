"use client";

import { useCallback } from "react";

import { useLocationParam, useNavigate } from "@/lib/state/location";

/** The changed file under review in the Changes view (`change`); null means the first one. */
export function useReviewedPath() {
  return useLocationParam("change");
}

/** Review another changed file. */
export function useReview() {
  const navigate = useNavigate();
  return useCallback((path: string) => navigate({ change: path }), [navigate]);
}
