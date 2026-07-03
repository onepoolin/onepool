import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Home, Ticket, Trophy } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[80dvh] flex flex-col items-center justify-center text-center px-4 py-20">
      <div className="text-9xl font-black text-primary/20 mb-4 leading-none">404</div>
      <h1 className="text-3xl font-bold mb-3">Page not found</h1>
      <p className="text-muted-foreground max-w-sm mx-auto mb-10">
        Looks like this page took the wrong ticket. The draw only accepts valid entries — let's get you back on track.
      </p>
      <div className="flex flex-wrap gap-3 justify-center">
        <Link href="/">
          <Button>
            <Home className="mr-2 h-4 w-4" /> Back to Home
          </Button>
        </Link>
        <Link href="/plans">
          <Button variant="outline">
            <Ticket className="mr-2 h-4 w-4" /> View Plans
          </Button>
        </Link>
        <Link href="/draws">
          <Button variant="outline">
            <Trophy className="mr-2 h-4 w-4" /> Past Draws
          </Button>
        </Link>
      </div>
    </div>
  );
}
