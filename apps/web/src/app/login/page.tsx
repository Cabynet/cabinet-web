import Image from "next/image"
import Link from "next/link"
import { CabinetBrand } from "@/components/cabinet-brand"
import { loginReturnPath } from "@/lib/login-redirect"
import cabinetPhoto from "../landing-cabinet.webp"
import { LoginForm } from "./login-form"

type LoginSearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function LoginPage({ searchParams }: { searchParams: LoginSearchParams }) {
  const { next, error } = await searchParams
  const requestedPath = Array.isArray(next) ? next[0] : next
  const returnTo = loginReturnPath(new URLSearchParams({ next: requestedPath ?? "" }).toString())
  const oauthError = (Array.isArray(error) ? error[0] : error) === "oauth_failed"

  return (
    <main className="mx-auto grid min-h-dvh max-w-[100rem] lg:grid-cols-[49fr_51fr]">
      <div className="grid grid-rows-[auto_1fr] px-5 sm:px-9 xl:px-12">
        <header className="flex min-h-20 items-center">
          <Link href="/" aria-label="Cabinet home" className="inline-flex min-h-11 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <CabinetBrand />
          </Link>
        </header>

        <section aria-labelledby="login-title" className="mx-auto w-full max-w-sm self-center pb-14 pt-4 sm:pb-24">
          <h1 id="login-title" className="font-serif text-5xl leading-none tracking-tight sm:text-6xl">Sign in to Cabinet</h1>
          <p className="mt-3 text-base leading-6 text-muted-foreground">Pick up where you left off in your library.</p>
          <LoginForm key={`${returnTo}-${oauthError}`} returnTo={returnTo} oauthError={oauthError} />
        </section>
      </div>

      <figure aria-hidden="true" className="m-5 ml-0 hidden min-h-0 overflow-hidden rounded-xl bg-[#293026] text-[#edf0e5] lg:grid lg:grid-rows-[1fr_auto]">
        <div className="relative min-h-0 bg-[#4b553b]">
          <Image src={cabinetPhoto} alt="" fill sizes="(min-width: 1600px) 800px, (min-width: 1024px) 51vw, 1px" className="object-cover object-[48%_42%]" />
        </div>
        <figcaption className="px-8 py-6 font-serif text-[clamp(2.25rem,4vw,4.25rem)] leading-none tracking-tight xl:px-10 xl:py-8">
          A place for what you keep.
        </figcaption>
      </figure>
    </main>
  )
}
