import { Link, useParams } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Calendar, BookOpen, Loader2 } from "lucide-react";
import { useGetBlogPost } from "@workspace/api-client-react";

export default function BlogPost() {
  const { slug } = useParams<{ slug: string }>();

  const { data: post, isLoading, isError } = useGetBlogPost(slug ?? "");

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!post || isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <h1 className="text-3xl font-bold">Post not found</h1>
        <p className="text-muted-foreground text-sm">This post may have been removed or the URL is incorrect.</p>
        <Link href="/blog">
          <Button variant="outline"><ArrowLeft className="mr-2 h-4 w-4" />Back to Blog</Button>
        </Link>
      </div>
    );
  }

  const lines = post.body.split("\n").filter(Boolean);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 max-w-3xl py-12 md:py-16">
        <Link href="/blog">
          <Button variant="ghost" size="sm" className="mb-8 -ml-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="mr-1 h-4 w-4" /> All posts
          </Button>
        </Link>

        <div className="flex items-center gap-3 mb-5">
          <Badge>Article</Badge>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Calendar className="h-3 w-3" />
            {new Date(post.createdAt).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}
          </div>
        </div>

        <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight mb-5">{post.title}</h1>
        {post.excerpt && (
          <p className="text-lg text-muted-foreground leading-relaxed mb-10 border-b pb-8">{post.excerpt}</p>
        )}

        <div className="prose prose-gray dark:prose-invert max-w-none space-y-5">
          {lines.map((block, i) => {
            if (block.startsWith("## ")) {
              return <h2 key={i} className="text-xl font-bold mt-8 mb-3">{block.slice(3)}</h2>;
            }
            if (block.startsWith("# ")) {
              return <h1 key={i} className="text-2xl font-bold mt-8 mb-3">{block.slice(2)}</h1>;
            }
            return <p key={i} className="text-muted-foreground leading-relaxed">{block}</p>;
          })}
        </div>

        <div className="mt-12 pt-8 border-t flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <BookOpen className="h-4 w-4" />
            <span>One Pool Blog</span>
          </div>
          <Link href="/blog">
            <Button variant="outline" size="sm">More posts →</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
