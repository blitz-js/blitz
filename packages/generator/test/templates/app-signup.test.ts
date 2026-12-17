import {beforeEach, describe, expect, it, vi} from "vitest"
import {ZodError} from "zod"

const mockHash = vi.fn(async (password: string) => `hashed:${password}`)
const mockCreateUser = vi.fn()

vi.mock("db", () => ({
  default: {
    user: {
      create: mockCreateUser,
    },
  },
}))

vi.mock("@blitzjs/auth/secure-password", () => ({
  SecurePassword: {
    hash: mockHash,
  },
}))

vi.mock("@blitzjs/rpc", () => ({
  resolver: {
    pipe:
      (...fns: Array<(input: any, ctx: any) => any>) =>
      async (input: any, ctx: any) => {
        let result = input
        for (const fn of fns) {
          result = await fn(result, ctx)
        }
        return result
      },
    zod: (schema: {parseAsync: (input: any) => Promise<any>}) => (input: any) =>
      schema.parseAsync(input),
  },
}))

describe("App Router signup mutation template", () => {
  const loadSignup = async () => {
    const signupTemplatePath: string = "../../templates/app/src/app/auth/mutations/signup"
    const mod = await import(signupTemplatePath)
    return mod.default
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockCreateUser.mockImplementation(async ({data, select}: any) => {
      const fullRecord = {
        id: 1,
        name: null,
        email: data.email,
        hashedPassword: data.hashedPassword,
        role: data.role ?? "USER",
      }
      if (!select) {
        return fullRecord
      }
      return Object.fromEntries(Object.entries(fullRecord).filter(([key]) => Boolean(select[key])))
    })
  })

  it("rejects empty or invalid credentials with ZodError instead of using fallback values", async () => {
    const signup = await loadSignup()
    const ctx = {session: {$create: vi.fn(), userId: 1}}

    await expect(signup({email: "", password: ""}, ctx)).rejects.toBeInstanceOf(ZodError)
    await expect(
      signup({email: "user@example.com", password: "short"}, ctx),
    ).rejects.toBeInstanceOf(ZodError)
    expect(mockHash).not.toHaveBeenCalled()
    expect(mockCreateUser).not.toHaveBeenCalled()
    expect(ctx.session.$create).not.toHaveBeenCalled()
  })

  it("normalizes email, trims password, selects safe fields, and creates session with USER role", async () => {
    const signup = await loadSignup()
    const ctx = {session: {$create: vi.fn(), userId: 1}}

    const result = await signup(
      {email: "Alice@Example.com", password: "  ValidPassword123!  "},
      ctx,
    )

    expect(mockHash).toHaveBeenCalledWith("ValidPassword123!")
    expect(mockCreateUser).toHaveBeenCalledWith({
      data: {
        email: "alice@example.com",
        hashedPassword: "hashed:ValidPassword123!",
        role: "USER",
      },
      select: {id: true, name: true, email: true, role: true},
    })
    expect(ctx.session.$create).toHaveBeenCalledWith({
      userId: 1,
      role: "USER",
    })
    expect(result).toEqual({
      id: 1,
      name: null,
      email: "alice@example.com",
      role: "USER",
    })
    expect(result).not.toHaveProperty("hashedPassword")
  })
})
