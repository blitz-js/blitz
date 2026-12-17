import {describe, it, expect, beforeEach} from "vitest"
import {getSession} from "./auth-sessions"
import type {SessionModel} from "../shared/types"

const store = new Map<string, SessionModel>()

beforeEach(() => {
  store.clear()
  process.env.SESSION_SECRET_KEY = "a".repeat(32)
  ;(globalThis as any).__BLITZ_SESSION_COOKIE_PREFIX = "blitz"
  ;(globalThis as any).sessionConfig = {
    method: "essential",
    sessionExpiryMinutes: 60,
    anonSessionExpiryMinutes: 60,
    getSession: async (h: string) => store.get(h) ?? null,
    getSessions: async (userId: any) => [...store.values()].filter((s) => s.userId === userId),
    createSession: async (s: SessionModel) => {
      store.set(s.handle, {...s})
      return s
    },
    updateSession: async (h: string, s: Partial<SessionModel>) => {
      const cur = store.get(h)
      if (!cur) return undefined
      const next = {...cur, ...s}
      store.set(h, next)
      return next
    },
    deleteSession: async (h: string) => {
      const cur = store.get(h)
      store.delete(h)
      return cur
    },
    isAuthorized: () => true,
  }
})

describe("$revokeAll", () => {
  it("revokes the current session and all other sessions of the same user", async () => {
    const newSession = () => getSession(new Request("http://localhost/", {method: "GET"}))
    const session1 = await newSession()
    await session1.$create({userId: 1})
    const session2 = await newSession()
    await session2.$create({userId: 1})
    const otherUser = await newSession()
    await otherUser.$create({userId: 2})

    await session1.$revokeAll()

    const remainingForUser1 = await (globalThis as any).sessionConfig.getSessions(1)
    expect(remainingForUser1).toHaveLength(0)
    const remainingForUser2 = await (globalThis as any).sessionConfig.getSessions(2)
    expect(remainingForUser2).toHaveLength(1)
  })
})
