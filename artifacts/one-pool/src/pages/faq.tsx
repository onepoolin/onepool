import { useListFaqEntries } from "@workspace/api-client-react";
import { ChevronDown, ChevronUp, HelpCircle, Loader2 } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Faq() {
  const { data: faqs, isLoading } = useListFaqEntries();
  const [open, setOpen] = useState<number | null>(null);

  const toggle = (id: number) => setOpen(open === id ? null : id);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <section className="border-b bg-muted/30 py-16 md:py-20">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="flex items-center gap-2 text-primary font-medium text-sm mb-4">
            <HelpCircle className="h-4 w-4" /> Help & FAQ
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Frequently Asked Questions
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl">
            Everything you need to know about One Pool — how it works, how to win, and how to get paid.
          </p>
        </div>
      </section>

      {/* FAQ list */}
      <section className="py-12 md:py-16">
        <div className="container mx-auto px-4 max-w-3xl">
          {isLoading ? (
            <div className="flex items-center justify-center py-24 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading…
            </div>
          ) : !faqs?.length ? (
            <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
              <HelpCircle className="h-10 w-10 opacity-20" />
              <p className="font-medium">No FAQ entries yet — check back soon.</p>
              <p className="text-sm">In the meantime, email us at{" "}
                <a href="mailto:support@onepool.in" className="text-primary hover:underline">support@onepool.in</a>
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border overflow-hidden">
              {faqs.map((faq) => (
                <div key={faq.id} className="bg-card">
                  <button
                    className="w-full flex items-center justify-between px-6 py-4 text-left gap-4 hover:bg-muted/40 transition-colors"
                    onClick={() => toggle(faq.id)}
                  >
                    <span className="font-medium text-sm md:text-base leading-snug">{faq.question}</span>
                    {open === faq.id
                      ? <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                      : <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />}
                  </button>
                  {open === faq.id && (
                    <div className="px-6 pb-5">
                      <p className="text-muted-foreground text-sm leading-relaxed">{faq.answer}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* CTA */}
          <div className="mt-12 text-center rounded-xl border bg-muted/30 px-6 py-10">
            <HelpCircle className="h-8 w-8 mx-auto mb-3 text-primary" />
            <h2 className="text-xl font-bold mb-2">Still have questions?</h2>
            <p className="text-muted-foreground text-sm mb-5">
              Our support team is happy to help. Reach us at{" "}
              <a href="mailto:support@onepool.in" className="text-primary hover:underline">
                support@onepool.in
              </a>
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/blog">
                <Button variant="outline">Read our blog</Button>
              </Link>
              <Link href="/plans">
                <Button>View plans</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
