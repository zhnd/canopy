import type { ReactNode } from "react";

export type PaneHeaderProps = { title: string; hint?: string; children?: ReactNode };

export type PaneMessageProps = { children: ReactNode; tone?: "error" };

export type PaneSkeletonProps = { rows?: number; className?: string };
