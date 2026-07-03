import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk, useUser } from '@clerk/react';
import { useGetMe } from "@workspace/api-client-react";
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from 'wouter';
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";

import Home from "@/pages/home";
import Dashboard from "@/pages/dashboard";
import Draws from "@/pages/draws";
import Plans from "@/pages/plans";
import Admin from "@/pages/admin";
import Games from "@/pages/games";
import Referrals from "@/pages/referrals";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import Refunds from "@/pages/refunds";
import Blog from "@/pages/blog";
import BlogPost from "@/pages/blog-post";
import Faq from "@/pages/faq";
import Wallet from "@/pages/wallet";
import Kyc from "@/pages/kyc";
import Onboarding from "@/pages/onboarding";
import Inbox from "@/pages/inbox";
import Profile from "@/pages/profile";
import NotFound from "@/pages/not-found";

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
  },
  variables: {
    colorPrimary: "hsl(24 100% 50%)",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-background rounded-2xl w-[440px] max-w-full border border-border",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    otpCodeField: "block w-full",
    otpCodeFieldInputs: "flex justify-center gap-2",
    otpCodeFieldInput: "block w-11 h-12 text-center text-lg font-semibold border border-input bg-background text-foreground rounded-md",
  },
};

function SignInPage() {
  return (
    <Layout>
      <div className="flex min-h-[80dvh] items-center justify-center bg-background px-4 py-12">
        <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} forceRedirectUrl={`${basePath}/dashboard`} />
      </div>
    </Layout>
  );
}

function SignUpPage() {
  return (
    <Layout>
      <div className="flex min-h-[80dvh] items-center justify-center bg-background px-4 py-12">
        <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} forceRedirectUrl={`${basePath}/dashboard`} />
      </div>
    </Layout>
  );
}

function SuspendedScreen({ reason, expiresAt }: { reason?: string; expiresAt?: string | null }) {
  const { signOut } = useClerk();
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="max-w-md w-full rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-4">
        <div className="h-14 w-14 rounded-full bg-destructive/10 border border-destructive/30 flex items-center justify-center mx-auto">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-destructive" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Account Suspended</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {reason ?? "Your account has been suspended. Please contact support."}
          </p>
          {expiresAt && (
            <p className="text-xs text-muted-foreground mt-2">
              Suspension expires: {new Date(expiresAt).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
        </div>
        <button
          className="mt-2 text-xs underline text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => signOut()}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

function ProtectedRoute({ component: Component, adminOnly = false, skipOnboarding = false }: { component: any, adminOnly?: boolean, skipOnboarding?: boolean }) {
  const { isLoaded, isSignedIn } = useUser();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: dbUser, isLoading: dbLoading, error: dbError } = useGetMe() as any;
  if (!isLoaded || (isSignedIn && dbLoading)) return null;
  if (!isSignedIn) return <Redirect to="/sign-in" />;

  // Show suspension screen if the user is banned
  const banPayload = dbError?.data ?? dbError?.response?.data;
  if (dbError?.status === 403 && banPayload?.banned) {
    return <SuspendedScreen reason={banPayload.reason} expiresAt={banPayload.expiresAt} />;
  }

  if (adminOnly && dbUser?.isAdmin !== true) return <Redirect to="/dashboard" />;
  if (!skipOnboarding && dbUser && !dbUser.onboardingCompleted) return <Redirect to="/onboarding" />;
  
  return (
    <Layout>
      <Component />
    </Layout>
  );
}

function PublicRoute({ component: Component }: { component: any }) {
  return (
    <Layout>
      <Component />
    </Layout>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);

  return null;
}

const queryClient = new QueryClient();

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Switch>
            <Route path="/" component={() => <PublicRoute component={Home} />} />
            <Route path="/draws" component={() => <PublicRoute component={Draws} />} />
            <Route path="/plans" component={() => <PublicRoute component={Plans} />} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/onboarding" component={() => <ProtectedRoute component={Onboarding} skipOnboarding />} />
            <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} />} />
            <Route path="/games" component={() => <ProtectedRoute component={Games} />} />
            <Route path="/admin" component={() => <ProtectedRoute component={Admin} adminOnly />} />
            <Route path="/referrals" component={() => <ProtectedRoute component={Referrals} />} />
            <Route path="/privacy" component={() => <PublicRoute component={Privacy} />} />
            <Route path="/terms" component={() => <PublicRoute component={Terms} />} />
            <Route path="/refunds" component={() => <PublicRoute component={Refunds} />} />
            <Route path="/blog/:slug" component={() => <PublicRoute component={BlogPost} />} />
            <Route path="/blog" component={() => <PublicRoute component={Blog} />} />
            <Route path="/faq" component={() => <PublicRoute component={Faq} />} />
            <Route path="/wallet" component={() => <ProtectedRoute component={Wallet} />} />
            <Route path="/kyc" component={() => <ProtectedRoute component={Kyc} />} />
            <Route path="/inbox" component={() => <ProtectedRoute component={Inbox} />} />
            <Route path="/profile" component={() => <ProtectedRoute component={Profile} />} />
            <Route component={() => <PublicRoute component={NotFound} />} />
          </Switch>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
