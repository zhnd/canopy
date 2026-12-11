// The file tree's changes: new file, new folder, rename, delete.

import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, test } from "node:test";

import { Key } from "webdriverio";

import { eventually, startApp, type TestApp, typeInCode } from "./app.mts";

let app: TestApp | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

const start = async () => {
  // `secret.txt` is gitignored: on disk, but not in the tree
  app = await startApp({
    files: { "a.txt": "hello\n", "src/b.txt": "b\n", ".gitignore": "secret.txt\n", "secret.txt": "s\n" },
    open: "a.txt",
  });
  await app.browser.$(">>>[data-item-path='a.txt']").waitForDisplayed({ timeout: 30_000 });
  return app;
};

const renameInput = (browser: WebdriverIO.Browser) => browser.$(">>>[data-item-rename-input]");

/** Rename the selected row with F2, typing over the whole name. */
async function renameTo(browser: WebdriverIO.Browser, name: string) {
  await browser.keys(Key.F2);
  await renameInput(browser).waitForDisplayed();
  await browser.keys([Key.Command, "a"]);
  await browser.keys(name);
  await browser.keys(Key.Enter);
}

test("new file: named in place, created, opened with the caret in it", async () => {
  const { browser, read } = await start();
  await browser.$('button[aria-label="新建文件"]').click();
  const input = renameInput(browser);
  await input.waitForDisplayed();
  // starts empty (VS Code)
  await browser.waitUntil(async () => (await input.getValue()) === "", { timeout: 2_000 });
  await browser.keys("new.txt");
  await browser.keys(Key.Enter);
  await eventually(browser, () => read("new.txt") === "", "the file was not created");
  // the new file's editor has the focus. (Typing right away is not tested: the
  // synthetic keys need a DOM selection, which a real keyboard does not.)
  await browser.$('[role="tab"]*=new.txt').waitForDisplayed();
  await browser.waitUntil(
    () =>
      browser.execute(() => {
        let el: Element | null = document.activeElement;
        while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
        return el?.getAttribute("contenteditable") === "true" && el.closest("[data-line]") === null;
      }),
    { timeout: 3_000, timeoutMsg: "the new file's editor did not get the focus" },
  );
  await typeInCode(browser, "Y");
  await browser.$("button=未保存").click();
  await eventually(browser, () => read("new.txt") === "Y", "typing in the new file did not save");
});

test("new file: entering no name or Escape creates nothing", async () => {
  const { browser, repo } = await start();
  await browser.$('button[aria-label="新建文件"]').click();
  await renameInput(browser).waitForDisplayed();
  await browser.keys(Key.Escape);
  await renameInput(browser).waitForDisplayed({ reverse: true });
  await new Promise((r) => setTimeout(r, 500));
  assert.deepEqual(
    ["新文件", "新文件 2"].filter((n) => existsSync(join(repo, n))),
    [],
  );
});

test("new folder", async () => {
  const { browser, repo } = await start();
  await browser.$('button[aria-label="新建文件夹"]').click();
  await renameInput(browser).waitForDisplayed();
  await browser.keys("lib");
  await browser.keys(Key.Enter);
  await eventually(
    browser,
    () => existsSync(join(repo, "lib")) && statSync(join(repo, "lib")).isDirectory(),
    "no folder",
  );
  await browser.$(">>>[data-item-path='lib/']").waitForDisplayed();
});

test("rename with F2: the file and its open tab follow", async () => {
  const { browser, read } = await start();
  await browser.$(">>>[data-item-path='a.txt']").click();
  await renameTo(browser, "c.txt");
  await eventually(browser, () => read("a.txt") === null && read("c.txt") === "hello\n", "not renamed");
  await browser.$('[role="tab"]*=c.txt').waitForDisplayed();
  await browser.$('[role="tab"]*=a.txt').waitForDisplayed({ reverse: true });
});

test("rename onto a name taken on disk is refused and the row goes back", async () => {
  const { browser, read } = await start();
  await browser.$(">>>[data-item-path='a.txt']").click();
  await renameTo(browser, "secret.txt");
  await browser.$(">>>[data-item-path='a.txt']").waitForDisplayed({ timeout: 3_000 });
  assert.equal(read("a.txt"), "hello\n");
  assert.equal(read("secret.txt"), "s\n");
});

test("delete asks, then moves to the trash and closes the tab", async () => {
  const { browser, read, trash, answer, asked } = await start();
  const row = browser.$(">>>[data-item-path='a.txt']");
  await row.click();
  await answer(false);
  await browser.keys([Key.Command, Key.Backspace]);
  await browser.waitUntil(async () => (await asked()).length === 1, { timeout: 3_000, timeoutMsg: "nothing asked" });
  assert.equal(read("a.txt"), "hello\n");

  await answer(true);
  await row.click();
  await browser.keys([Key.Command, Key.Backspace]);
  await eventually(browser, () => read("a.txt") === null, "not deleted");
  assert.ok(existsSync(join(trash, "a.txt")), "not in the trash folder");
  await browser.$('[role="tab"]*=a.txt').waitForDisplayed({ reverse: true });
});
