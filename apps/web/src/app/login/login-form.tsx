"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Eye, EyeSlash, GithubLogo, GoogleLogo } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { authClient } from "@/lib/auth-client"

const providers = [
  { id: "google", name: "Google", Icon: GoogleLogo },
  { id: "github", name: "GitHub", Icon: GithubLogo },
] as const

type Provider = (typeof providers)[number]["id"]
type SignInRequest = { method: "email"; email: string; password: string } | { method: Provider }

function signInError(method: SignInRequest["method"], message: string) {
  if (/too many|rate limit/i.test(message)) return "Too many attempts. Wait a few minutes and try again."
  if (/failed to fetch|network|load failed/i.test(message)) return "Couldn’t connect to Cabinet. Check your connection and try again."
  if (/oauth login/i.test(message)) return "Use the Google or GitHub account you signed up with."
  if (/invalid (email|credentials)|unauthorized/i.test(message)) return "Check your email and password and try again."
  if (method === "email") return "Couldn’t sign in with email. Try again."
  const provider = providers.find(({ id }) => id === method)?.name
  return `Couldn’t continue with ${provider}. Try again or choose another sign-in method.`
}

export function LoginForm({ returnTo, oauthError }: { returnTo: string; oauthError: boolean }) {
  const router = useRouter()
  const { data: session } = authClient.useSession()
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState<SignInRequest["method"] | null>(null)
  const [error, setError] = useState(oauthError ? "Sign-in was cancelled or didn’t finish. Choose a sign-in method to try again." : null)
  const signingIn = useRef(false)
  const [mode, setMode] = useState<"login" | "signup" | "verify">("login")
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (session) router.replace(returnTo)
  }, [returnTo, router, session])

  async function signIn(request: SignInRequest) {
    if (signingIn.current) return
    signingIn.current = true
    setPending(request.method)
    setError(null)

    try {
      if (request.method === "email") {
        const result = await authClient.signIn.email({ email: request.email, password: request.password })
        if (result.error) throw new Error(result.error.message)
        // Start the destination with a fresh session query after the cookie is set.
        window.location.replace(returnTo)
      } else {
        const origin = window.location.origin
        const result = await authClient.signIn.social({
          provider: request.method,
          callbackURL: `${origin}${returnTo}`,
          errorCallbackURL: `${origin}/login?next=${encodeURIComponent(returnTo)}`,
        })
        if (result.error || !result.data?.url) throw new Error(result.error?.message)
      }
    } catch (failure) {
      setError(signInError(request.method, failure instanceof Error ? failure.message : ""))
      signingIn.current = false
      setPending(null)
    }
  }

  async function createAccount(values: FormData) {
    if (signingIn.current) return
    signingIn.current = true
    setError(null)
    setPending("email")
    try {
      if (mode === "verify") {
        await authClient.verifyEmail(String(values.get("code") ?? "").trim())
        setNotice("Email verified. Sign in to open your library.")
        setMode("login")
      } else {
        const result = await authClient.signUp.email({
          name: String(values.get("name") ?? "").trim(),
          email: String(values.get("email") ?? "").trim(),
          password: String(values.get("password") ?? ""),
        })
        if (result.error) throw new Error(result.error.message)
        if (!result.data?.verificationRequired) {
          window.location.replace(returnTo)
          return
        }
        setMode("verify")
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.")
    } finally {
      signingIn.current = false
      setPending(null)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    if (mode !== "login") {
      void createAccount(values)
      return
    }
    void signIn({
      method: "email",
      email: String(values.get("email") ?? "").trim(),
      password: String(values.get("password") ?? ""),
    })
  }

  if (session) return <p role="status" className="mt-8 text-sm text-muted-foreground">Opening your library…</p>

  return (
    <div className="mt-8 space-y-6">
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm leading-5 text-destructive">
          {error}
        </p>
      )}

      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}

      <form key={mode} method="post" onSubmit={handleSubmit} className="grid gap-4">
        {mode === "signup" && (
          <label className="grid gap-2 text-sm font-medium">
            Name
            <Input name="name" autoComplete="name" minLength={2} maxLength={100} required disabled={pending !== null} className="h-12 bg-card px-4 dark:bg-card" />
          </label>
        )}
        {mode === "verify" ? (
          <label className="grid gap-2 text-sm font-medium">
            Verification code
            <span className="font-normal text-muted-foreground">If the address is eligible, Cabinet will email you a code. Paste it here within 30 minutes.</span>
            <Input name="code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required disabled={pending !== null} className="h-12 bg-card px-4 dark:bg-card" />
          </label>
        ) : <>
        <div className="grid gap-2">
          <label htmlFor="login-email" className="text-sm font-medium">Email address</label>
          <Input id="login-email" name="email" type="email" autoComplete="username" spellCheck={false} required disabled={pending !== null} className="h-12 bg-card px-4 md:text-base dark:bg-card" />
        </div>

        <div className="grid gap-2">
          <label htmlFor="login-password" className="text-sm font-medium">Password</label>
          <div className="relative">
            <Input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 8 : undefined} spellCheck={false} required disabled={pending !== null} className="h-12 bg-card pl-4 pr-14 md:text-base dark:bg-card" />
            <Button type="button" variant="ghost" size="icon" className="absolute right-0.5 top-0.5 size-11 text-muted-foreground" aria-label={showPassword ? "Hide password" : "Show password"} disabled={pending !== null} onClick={() => setShowPassword(value => !value)}>
              {showPassword ? <EyeSlash aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
        </div>

        </>}

        <Button type="submit" disabled={pending !== null} className="mt-1 h-12 justify-between bg-library-olive px-4 text-background hover:bg-library-olive/90 sm:h-12">
          {pending === "email" ? "Please wait…" : mode === "signup" ? "Create account" : mode === "verify" ? "Verify email" : "Sign in"}
          <ArrowRight aria-hidden="true" />
        </Button>
      </form>

      <div className="grid gap-2.5" role="group" aria-labelledby="other-sign-in">
        <p id="other-sign-in" className="text-sm text-muted-foreground">Or continue with</p>
        <div className="grid grid-cols-2 gap-2.5">
          {providers.map(({ id, name, Icon }) => (
            <Button key={id} type="button" variant="outline" className="h-12 gap-2 bg-card sm:h-12 dark:bg-card" disabled={pending !== null} onClick={() => void signIn({ method: id })}>
              <Icon aria-hidden="true" />
              {pending === id ? "Opening…" : name}
            </Button>
          ))}
        </div>
        <Button type="button" variant="link" className="w-fit px-0" disabled={pending !== null} onClick={() => {
          setMode(mode === "login" || mode === "verify" ? "signup" : "login")
          setError(null)
          setNotice(null)
          setShowPassword(false)
        }}>
          {mode === "login" ? "Create an account with email" : mode === "verify" ? "Start again" : "Back to sign in"}
        </Button>
      </div>
      <p role="status" className="sr-only">{pending ? "Submitting…" : ""}</p>
    </div>
  )
}
