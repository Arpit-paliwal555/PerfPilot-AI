import { Header } from "../../components/brand";
import { Button } from "../../components/ui/button";
import { KeyRound, ArrowRight } from "lucide-react";
import Link from "next/link";
export const metadata = { title: "Sign in" };
import { SignIn } from "../../components/account";
export default async function Auth({
  searchParams,
}: {
  searchParams: Promise<{ failed?: string; expired?: string }>;
}) {
  const params = await searchParams;
  const failed = params.failed === "1" || params.expired === "1";
  return (
    <>
      <Header />
      <main id="main" className="hero grid min-h-[75vh] place-items-center p-5">
        <section className="panel max-w-md p-8 text-center">
          <span className="iconbox">
            <KeyRound />
          </span>
          {failed && (
            <p role="alert">Sign-in failed or expired. Please try again.</p>
          )}
          <SignIn />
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
