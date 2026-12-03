import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test"
import { runCommand } from "citty"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

import { auth } from "~/auth"
import * as oauth from "~/lib/auth/oauth/codex"

const originalHome = process.env.COPILOT_API_HOME
let root: string
let apiHome: string

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "codex-long-login-"))
  apiHome = path.join(root, "instance")
  process.env.COPILOT_API_HOME = apiHome
})

afterEach(() => {
  mock.restore()
  if (originalHome === undefined) delete process.env.COPILOT_API_HOME
  else process.env.COPILOT_API_HOME = originalHome
  fs.rmSync(root, { recursive: true, force: true })
})

test("registered check and legacy launcher report the same home without starting OAuth", async () => {
  const login = spyOn(oauth, "loginCodex").mockRejectedValue(
    new Error("unexpected login"),
  )
  const log = spyOn(console, "log").mockImplementation(() => {})
  const expected = { apiHome, callbackTimeoutMs: 600_000, startsGateway: false }

  await runCommand(auth, { rawArgs: ["codex-login-600", "--check"] })
  const output: unknown = log.mock.calls[0][0]
  assert(typeof output === "string")
  expect(JSON.parse(output)).toEqual(expected)
  expect(login).not.toHaveBeenCalled()

  const script = Bun.spawnSync({
    cmd: [process.execPath, "run", "scripts/codex-login-600.ts", "--check"],
    cwd: path.join(import.meta.dir, ".."),
    env: { ...process.env, HOME: root, USERPROFILE: root },
    timeout: 5000,
  })
  expect(script.exitCode).toBe(0)
  expect(JSON.parse(script.stdout.toString())).toEqual(expected)
  expect(fs.existsSync(apiHome)).toBe(false)
})

test("registered login requires an explicit home and passes ten minutes to OAuth", async () => {
  const login = spyOn(oauth, "loginCodex").mockRejectedValue(
    new Error("stubbed OAuth"),
  )
  delete process.env.COPILOT_API_HOME
  await assert.rejects(
    runCommand(auth, { rawArgs: ["codex-login-600"] }),
    /Set COPILOT_API_HOME to the original instance home/u,
  )
  expect(login).not.toHaveBeenCalled()

  process.env.COPILOT_API_HOME = apiHome
  await assert.rejects(
    runCommand(auth, { rawArgs: ["codex-login-600"] }),
    /stubbed OAuth/u,
  )
  expect(login).toHaveBeenCalledTimes(1)
  expect(login.mock.calls[0][0].callbackTimeoutMs).toBe(600_000)
  expect(fs.existsSync(apiHome)).toBe(false)
})
