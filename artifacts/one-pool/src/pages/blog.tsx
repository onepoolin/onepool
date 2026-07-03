import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight, BookOpen, Calendar, Loader2 } from "lucide-react";
import { useListBlogPosts } from "@workspace/api-client-react";

const tagColor = (tag: string) =>
  tag === "Company" ? "default" : tag === "Product" ? "secondary" : "outline";

export default function Blog() {
  const { data: posts, isLoading } = useListBlogPosts();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <section className="border-b bg-muted/30 py-16 md:py-20">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="flex items-center gap-2 text-primary font-medium text-sm mb-4">
            <BookOpen className="h-4 w-4" /> One Pool Blog
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Stories, updates, and insights
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl">
            Behind-the-scenes looks at how One Pool works, why we built it the way we did, and what's coming next.
          </p>
        </div>
      </section>

      {/* Posts */}
      <section className="py-12 md:py-16">
        <div className="container mx-auto px-4 max-w-4xl">
          {isLoading ? (
            <div className="flex items-center justify-center py-24 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading posts…
            </div>
          ) : !posts?.length ? (
            <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
              <BookOpen className="h-10 w-10 opacity-20" />
              <p className="font-medium">No posts yet — check back soon.</p>
            </div>
          ) : (
            <div className="grid gap-8">
              {posts.map((post) => (
                <Link key={post.slug} href={`/blog/${post.slug}`}>
                  <Card className="hover:shadow-md transition-shadow cursor-pointer group">
                    <CardHeader>
                      <div className="flex items-center gap-3 mb-3">
                        <Badge variant={tagColor("Article") as any}>Article</Badge>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {new Date(post.createdAt).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}
                        </div>
                      </div>
                      <CardTitle className="text-xl group-hover:text-primary transition-colors leading-snug">
                        {post.title}
                      </CardTitle>
                      {post.excerpt && (
                        <CardDescription className="text-sm mt-2 leading-relaxed">
                          {post.excerpt}
                        </CardDescription>
                      )}
                    </CardHeader>
                    <CardContent>
                      <span className="text-primary text-sm font-medium flex items-center gap-1 group-hover:gap-2 transition-all">
                        Read post <ArrowRight className="h-4 w-4" />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
