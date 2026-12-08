/*---------------------------------------------------------------------------------------------
 *  Swimlane layout and drawing ported from Visual Studio Code's Source Control Graph:
 *  src/vs/workbench/contrib/scm/browser/scmHistory.ts
 *  (toISCMHistoryItemViewModelArray, renderSCMHistoryItemGraph).
 *
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License (https://github.com/microsoft/vscode/blob/main/LICENSE.txt).
 *
 *  Changes for Canopy: pure data instead of DOM (paths/circles returned as
 *  values and drawn by React), parents looked up through a Map instead of a
 *  linear scan (100k-commit repos), theme colors replaced by fixed hues,
 *  incoming/outgoing pseudo-items dropped.
 *--------------------------------------------------------------------------------------------*/

import type { CommitSummary } from "./api";

export const SWIMLANE_HEIGHT = 26;
export const SWIMLANE_WIDTH = 11;
const SWIMLANE_CURVE_RADIUS = 5;
const CIRCLE_RADIUS = 4;

/** VS Code's scmGraph.foreground1..5. */
export const LANE_COLORS = ["#FFB000", "#DC267F", "#994F00", "#40B0A6", "#B66DFF"];
/** scmGraph.historyItemRefColor / RemoteRefColor (chartsBlue / chartsPurple). */
export const REF_COLOR = "#3794ff";
export const REMOTE_REF_COLOR = "#b180d7";

type Lane = { id: string; color: string };

export type GraphRow = {
  commit: CommitSummary;
  isHead: boolean;
  input: Lane[];
  output: Lane[];
};

/** What one row hands to the next: the lanes leaving it and the last color used. */
type LayoutState = { lanes: Lane[]; colorIndex: number };

const START: LayoutState = { lanes: [], colorIndex: -1 };

/**
 * Lay out a run of commits, continuing from `state` (the lanes and color
 * left by the commit before them). One view model per commit: the lanes
 * entering the row (input) and leaving it (output). Commits must be in
 * topological order, newest first.
 */
function layoutRun(
  commits: CommitSummary[],
  headRefColor: Map<string, string>,
  state: LayoutState,
): { rows: GraphRow[]; state: LayoutState } {
  const rows: GraphRow[] = [];
  // merge parents are looked up within this run (they come after their child)
  const byId = new Map(commits.map((c) => [c.sha, c]));
  let colorIndex = state.colorIndex;
  const nextColor = () => {
    colorIndex = (colorIndex + 1) % LANE_COLORS.length;
    return LANE_COLORS[colorIndex];
  };
  // lanes of commits carrying a colored ref (current branch, upstream) keep that color
  const labelColor = (c: CommitSummary | undefined) => {
    for (const r of c?.refs ?? []) {
      const color = headRefColor.get(r.name);
      if (color) return color;
    }
    return undefined;
  };

  let lanes = state.lanes;
  for (const commit of commits) {
    const isHead = commit.refs.some((r) => r.kind === "head" || r.kind === "detached_head");
    const input = lanes.map((l) => ({ ...l }));
    const output: Lane[] = [];
    let firstParentAdded = false;

    // first parent continues the lane this commit arrived on
    if (commit.parents.length > 0) {
      for (const node of input) {
        if (node.id === commit.sha) {
          if (!firstParentAdded) {
            output.push({ id: commit.parents[0], color: labelColor(commit) ?? node.color });
            firstParentAdded = true;
          }
          continue;
        }
        output.push({ ...node });
      }
    }

    // remaining (or all, for a branch tip) parents open new lanes
    for (let i = firstParentAdded ? 1 : 0; i < commit.parents.length; i++) {
      const color = (i === 0 ? labelColor(commit) : labelColor(byId.get(commit.parents[i]))) ?? nextColor();
      output.push({ id: commit.parents[i], color });
    }

    rows.push({ commit, isHead, input, output });
    lanes = output;
  }
  return { rows, state: { lanes, colorIndex } };
}

/** A page laid out after a given previous page with given ref colors. */
type PageLayout = { after: readonly CommitSummary[] | null; colors: string; rows: GraphRow[]; state: LayoutState };
const pageLayouts = new WeakMap<readonly CommitSummary[], PageLayout>();

/**
 * Lay out the log page by page. Each laid-out page is cached by its commits
 * array, so loading the next page lays out only that page, continuing from
 * the previous page's last lanes; rows already laid out keep their objects
 * (memoized rows do not re-render, colors do not shift). Pages are reused
 * only after the same previous page and with the same ref colors.
 */
export function layoutPages(pages: readonly (readonly CommitSummary[])[], headRefColor: Map<string, string>): GraphRow[] {
  const colors = [...headRefColor].join(";");
  const out: GraphRow[][] = [];
  let state = START;
  let after: readonly CommitSummary[] | null = null;
  for (const commits of pages) {
    let page = pageLayouts.get(commits);
    if (!page || page.after !== after || page.colors !== colors) {
      const run = layoutRun(commits as CommitSummary[], headRefColor, state);
      page = { after, colors, ...run };
      pageLayouts.set(commits, page);
    }
    out.push(page.rows);
    state = page.state;
    after = commits;
  }
  return out.flat();
}

export type GraphShape = {
  width: number;
  paths: { d: string; color: string }[];
  circle: { cx: number; cy: number; color: string; kind: "node" | "merge" | "head" };
};

function findLastIndex(lanes: Lane[], id: string) {
  for (let i = lanes.length - 1; i >= 0; i--) if (lanes[i].id === id) return i;
  return -1;
}

/** SVG geometry for one row (VS Code renderSCMHistoryItemGraph, as data). */
export function rowShape(row: GraphRow): GraphShape {
  const { commit, input, output } = row;
  const H = SWIMLANE_HEIGHT;
  const W = SWIMLANE_WIDTH;
  const mid = H / 2;
  const paths: GraphShape["paths"] = [];

  const inputIndex = input.findIndex((n) => n.id === commit.sha);
  const circleIndex = inputIndex !== -1 ? inputIndex : input.length;
  const circleColor =
    circleIndex < output.length
      ? output[circleIndex].color
      : circleIndex < input.length
        ? input[circleIndex].color
        : REF_COLOR;

  let outIdx = 0;
  for (let index = 0; index < input.length; index++) {
    const color = input[index].color;
    if (input[index].id === commit.sha) {
      if (index !== circleIndex) {
        // another lane converging on this commit: draw /‾
        paths.push({
          color,
          // (VS Code ends this arc at y=W because its rows are 2W tall; ours are taller)
          d: `M ${W * (index + 1)} 0 A ${W} ${W} 0 0 1 ${W * index} ${mid} H ${W * (circleIndex + 1)}`,
        });
      } else {
        outIdx++;
      }
    } else if (outIdx < output.length && input[index].id === output[outIdx].id) {
      if (index === outIdx) {
        paths.push({ color, d: `M ${W * (index + 1)} 0 V ${H}` });
      } else {
        // lane shifts left: | / ‾ / |
        const x = W * (index + 1);
        const x2 = W * (outIdx + 1);
        paths.push({
          color,
          d: [
            `M ${x} 0`,
            `V ${mid - SWIMLANE_CURVE_RADIUS}`,
            `A ${SWIMLANE_CURVE_RADIUS} ${SWIMLANE_CURVE_RADIUS} 0 0 1 ${x - SWIMLANE_CURVE_RADIUS} ${mid}`,
            `H ${x2 + SWIMLANE_CURVE_RADIUS}`,
            `A ${SWIMLANE_CURVE_RADIUS} ${SWIMLANE_CURVE_RADIUS} 0 0 0 ${x2} ${mid + SWIMLANE_CURVE_RADIUS}`,
            `V ${H}`,
          ].join(" "),
        });
      }
      outIdx++;
    }
  }

  // merge parents branching out of this commit: ‾\
  for (let i = 1; i < commit.parents.length; i++) {
    const p = findLastIndex(output, commit.parents[i]);
    if (p === -1) continue;
    paths.push({
      color: output[p].color,
      d: `M ${W * p} ${mid} A ${W} ${W} 0 0 1 ${W * (p + 1)} ${H} M ${W * p} ${mid} H ${W * (circleIndex + 1)}`,
    });
  }

  // | into the node, | out of the node
  if (inputIndex !== -1) {
    paths.push({ color: input[inputIndex].color, d: `M ${W * (circleIndex + 1)} 0 V ${mid}` });
  }
  if (commit.parents.length > 0) {
    paths.push({ color: circleColor, d: `M ${W * (circleIndex + 1)} ${mid} V ${H}` });
  }

  return {
    width: W * (Math.max(input.length, output.length, 1) + 1),
    paths,
    circle: {
      cx: W * (circleIndex + 1),
      cy: mid,
      color: circleColor,
      kind: row.isHead ? "head" : commit.parents.length > 1 ? "merge" : "node",
    },
  };
}

export { CIRCLE_RADIUS };
