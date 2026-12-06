"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { GithubLogo, GoogleLogo } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { authClient } from "@/lib/auth-client"
import { loginReturnPath } from "@/lib/login-redirect"

export default function LoginPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isSigningIn, setIsSigningIn] = useState(false)
  const { data: session } = authClient.useSession()

  useEffect(() => {
    if (session) router.replace(loginReturnPath(window.location.search))
  }, [session, router])

  useEffect(() => {
    // The API sends failed or cancelled sign-ins back here with error=oauth_failed.
    if (new URLSearchParams(window.location.search).has("error")) {
      setError("Sign-in failed or was cancelled. Try again with a verified email.")
    }
  }, [])

  async function handleSocialSignIn(provider: "github" | "google") {
    if (isSigningIn) return
    setIsSigningIn(true)
    setError(null)
    try {
      const { error: signInError } = await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}${loginReturnPath(window.location.search)}`,
        errorCallbackURL: `${window.location.origin}/login?next=${encodeURIComponent(loginReturnPath(window.location.search))}`,
      })
      if (signInError)
        throw new Error(signInError.message || "Sign-in failed. Try again.")
    } catch (failure) {
      const message =
        failure instanceof Error
          ? failure.message
          : "Sign-in failed. Try again."
      if (message.toLowerCase().includes("failed to fetch")) {
        setError(
          `Could not connect to the API server (${process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"}). Please ensure the backend server is running.`
        )
      } else {
        setError(message)
      }
    } finally {
      setIsSigningIn(false)
    }
  }

  if (session) {
    return (
      <div
        className="flex min-h-[100dvh] items-center justify-center bg-brand-canvas text-sm text-brand-muted"
        role="status"
      >
        Redirecting to Cabinet...
      </div>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-5 sm:px-8">
      <header className="mx-auto flex min-h-20 w-full max-w-sm items-center">
        <Link href="/" className="font-serif text-3xl">Cabinet</Link>
      </header>
      <section className="mx-auto flex w-full max-w-sm flex-col gap-6 pb-20 pt-12 sm:pt-20">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in to Cabinet</h1>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-3">
          <Button
            variant="outline"
            className="h-11"
            disabled={isSigningIn}
            onClick={() => handleSocialSignIn("github")}
          >
            <GithubLogo data-icon="inline-start" />
            Continue with GitHub
          </Button>
          <Button
            variant="outline"
            className="h-11"
            disabled={isSigningIn}
            onClick={() => handleSocialSignIn("google")}
          >
            <GoogleLogo data-icon="inline-start" />
            Continue with Google
          </Button>
          <p className="text-xs leading-relaxed text-brand-muted">
            Your account is created the first time you sign in.
          </p>
        </div>
      </section>
    </main>
  )
}
