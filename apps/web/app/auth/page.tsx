import { Header } from "../../components/brand";
import { Button } from "../../components/ui/button";
import { KeyRound, ArrowRight } from "lucide-react";
import Link from "next/link";
export const metadata = { title: "Sign in" };
export default function Auth() {
  return (
    <>
      <Header />
      <main id="main" className="hero grid min-h-[75vh] place-items-center p-5">
        <section className="panel max-w-md p-8 text-center">
          <span className="iconbox">
            <KeyRound />
          </span>
          <h1 className="my-5 text-3xl">Sign in with GitHub</h1>
          <p id="availability">
            GitHub App authentication isn’t available yet. You can explore the
            dashboard without connecting a repository.
          </p>
          <Button
            disabled
            aria-describedby="availability"
            className="my-6 w-full"
          >
            Continue with GitHub
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/dashboard">
              Explore dashboard <ArrowRight />
            </Link>
          </Button>
        </section>
      </main>
    </>
  );
}
