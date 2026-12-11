// The Changes view: staged and unstaged changes in their own groups, each showing its own part of a file.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { afterEach, test } from "node:test";

import { startApp, type TestApp } from "./app.mts";

let app: TestApp | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

/** The text the window shows, shadow roots (the code views) included. */
const shownText = (browser: WebdriverIO.Browser) =>
  browser.execute(() => {
    const walk = (n: Node): string =>
      (n instanceof Element && n.shadowRoot ? walk(n.shadowRoot) : "") +
      (n.nodeType === Node.TEXT_NODE ? (n.textContent ?? "") : [...n.childNodes].map(walk).join(" "));
    return walk(document.body);
  });

test("a file staged and changed again is in both groups, each with its own part", async () => {
  app = await startApp({ files: { "a.txt": "one\n" }, open: "a.txt" });
  const { browser, repo, write } = app;
  write("a.txt", "one\nstaged line\n");
  execFileSync("git", ["add", "a.txt"], { cwd: repo });
  write("a.txt", "one\nstaged line\nworktree line\n");
  write("new.txt", "untracked\n");

  await browser.$('a[aria-label="改动"]').click();
  await browser.$("button*=暂存的改动").waitForDisplayed();
  // a.txt in both groups, new.txt (untracked) only under "改动"; each row starts with its status letter
  const rowNames = async () => (await browser.$$('button[role="option"]').map((b) => b.getText())).map((t) => t.trim());
  await browser.waitUntil(async () => (await rowNames()).length === 3, { timeoutMsg: "the rows did not show" });
  assert.deepEqual(await rowNames(), ["Ma.txt", "Ma.txt", "Unew.txt"]);

  // the staged entry: HEAD against the index, without the unstaged line
  await browser.$$('button[role="option"]')[0].click();
  await browser.$("span*=暂存区相对 HEAD").waitForDisplayed();
  await browser.waitUntil(async () => (await shownText(browser)).includes("staged line"), {
    timeoutMsg: "the staged part did not show",
  });
  assert.ok(!(await shownText(browser)).includes("worktree line"), "the staged part shows the unstaged line");

  // the unstaged entry: the index against the working tree
  await browser.$$('button[role="option"]')[1].click();
  await browser.$("span*=工作区相对暂存区").waitForDisplayed();
  await browser.waitUntil(async () => (await shownText(browser)).includes("worktree line"), {
    timeoutMsg: "the unstaged part did not show",
  });
});

test("an untracked file staged for deletion opens from the group it was picked in", async () => {
  app = await startApp({ files: { "f.txt": "kept on disk\n" }, open: "f.txt" });
  const { browser, repo } = app;
  // `git rm --cached`: a staged deletion and an untracked file at one path
  execFileSync("git", ["rm", "-q", "--cached", "f.txt"], { cwd: repo });

  await browser.$('a[aria-label="改动"]').click();
  await browser.$("button*=暂存的改动").waitForDisplayed();
  const options = () => browser.$$('button[role="option"]');
  await browser.waitUntil(async () => (await options()).length === 2, { timeoutMsg: "the rows did not show" });
  assert.deepEqual(
    (await options().map((b) => b.getText())).map((t) => t.trim()),
    ["Df.txt", "Uf.txt"],
  );
  await (await options())[1].click();
  await browser.waitUntil(async () => (await options()[1].getAttribute("aria-selected")) === "true", {
    timeoutMsg: "the untracked row was not selected",
  });
  assert.equal(await options()[0].getAttribute("aria-selected"), "false");
});

test("groups fold on their own, in the list and the tree", async () => {
  app = await startApp({ files: { "src/a.txt": "one\n", "b.txt": "one\n" }, open: "b.txt" });
  const { browser, repo, write } = app;
  write("src/a.txt", "two\n");
  execFileSync("git", ["add", "src/a.txt"], { cwd: repo });
  write("b.txt", "two\n");

  await browser.$('a[aria-label="改动"]').click();
  const staged = browser.$("button*=暂存的改动");
  await staged.waitForDisplayed();
  const names = async () => (await browser.$$('button[role="option"]').map((b) => b.getText())).map((t) => t.trim());
  await browser.waitUntil(async () => (await names()).length === 2, { timeoutMsg: "the rows did not show" });

  await staged.click();
  await browser.waitUntil(async () => (await names()).length === 1, { timeoutMsg: "the staged group did not fold" });
  assert.deepEqual(await names(), ["Mb.txt"]);
  await staged.click();

  // the tree: the staged file sits under its folder, a folder row of its own group
  await browser.$('button[aria-label="按目录树显示"]').click();
  await browser.$('button[title="src"]').waitForDisplayed();
  await browser.$('button[title="src"]').click();
  await browser.waitUntil(async () => (await names()).length === 1, { timeoutMsg: "the folder did not close" });
  assert.deepEqual(await names(), ["Mb.txt"]);
});
