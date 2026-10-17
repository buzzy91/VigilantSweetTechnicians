import { useEffect } from "react";
import { ClerkProvider, Show, SignIn, SignUp, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Redirect, Route, Router as WouterRouter, Switch, useLocation } from "wouter";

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
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in environment.");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#80d2ff",
    colorForeground: "#e7f0fa",
    colorMutedForeground: "#9aadc1",
    colorDanger: "#ff8b96",
    colorBackground: "#111b29",
    colorInput: "#0b1420",
    colorInputForeground: "#e7f0fa",
    colorNeutral: "#344a62",
    fontFamily: "'Manrope', sans-serif",
    borderRadius: "0.65rem",
  },
  elements: {
    rootBox: { width: "100%", display: "flex", justifyContent: "center" },
    cardBox: {
      width: "440px",
      maxWidth: "100%",
      overflow: "hidden",
      borderRadius: "18px",
      border: "1px solid #2a3d53",
      background: "linear-gradient(150deg, #121e2d, #0d1622)",
      boxShadow: "0 30px 90px rgba(0,0,0,.32)",
    },
    card: { background: "transparent", boxShadow: "none", border: 0 },
    footer: { background: "transparent", boxShadow: "none", border: 0 },
    headerTitle: { color: "#e7f0fa", fontWeight: 700, letterSpacing: "-.04em" },
    headerSubtitle: { color: "#a3b5c8" },
    socialButtonsBlockButtonText: { color: "#d9e7f4", fontWeight: 600 },
    formFieldLabel: { color: "#cbd9e7", fontWeight: 600 },
    footerActionLink: { color: "#8fd6ff", fontWeight: 700 },
    footerActionText: { color: "#9aadc1" },
    dividerText: { color: "#8ea3b8" },
    identityPreviewEditButton: { color: "#8fd6ff" },
    formFieldSuccessText: { color: "#7ce0bb" },
    alertText: { color: "#ffd2d7" },
    logoBox: { marginBottom: "12px" },
    logoImage: { maxHeight: "38px" },
    socialButtonsBlockButton: {
      background: "#152437",
      border: "1px solid #344a62",
      borderRadius: "8px",
      minHeight: "42px",
    },
    formButtonPrimary: {
      color: "#07131d",
      background: "#91d9ff",
      border: "1px solid #91d9ff",
      borderRadius: "8px",
      fontWeight: 800,
      minHeight: "44px",
      boxShadow: "none",
    },
    formFieldInput: {
      color: "#e7f0fa",
      background: "#0b1420",
      border: "1px solid #344a62",
      borderRadius: "8px",
      minHeight: "42px",
    },
    footerAction: { color: "#9aadc1" },
    dividerLine: { background: "#30445b" },
    alert: { color: "#ffd2d7", background: "#2b1922", border: "1px solid #70414d" },
    otpCodeFieldInput: {
      color: "#e7f0fa",
      background: "#0b1420",
      border: "1px solid #344a62",
      borderRadius: "8px",
    },
    formFieldRow: { gap: "7px" },
    main: { gap: "18px" },
  },
};

function BrandMark() {
  return (
    <span className="brand-symbol" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M12 2.8 20 6v5.2c0 5.1-3.4 8.5-8 10-4.6-1.5-8-4.9-8-10V6l8-3.2Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="m8.5 12.1 2.2 2.2 4.8-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function FeatureIcon({ kind }: { kind: "shield" | "stream" | "display" }) {
  const paths = {
    shield: <><path d="M12 2.8 20 6v5.2c0 5.1-3.4 8.5-8 10-4.6-1.5-8-4.9-8-10V6l8-3.2Z" /><path d="m8.5 12.1 2.2 2.2 4.8-5" /></>,
    stream: <><path d="M3 7a13 13 0 0 1 18 0M6 10a9 9 0 0 1 12 0M9 13a4.5 4.5 0 0 1 6 0" /><path d="M12 17h.01" strokeWidth="2.5" /></>,
    display: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></>,
  };
  return <span className="feature-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]}</svg></span>;
}

function WelcomePage() {
  return (
    <div className="welcome">
      <header className="welcome-header">
        <a className="brand-lockup" href={basePath || "/"}>
          <BrandMark />
          <span><span className="brand-word">AuraRise Cyber Defense</span><span className="brand-caption">Device security intelligence</span></span>
        </a>
        <div className="header-actions">
          <span className="header-note">PRIVATE SELF-CHECK / NO REMOTE SCAN</span>
          <a className="header-signin" href={`${basePath}/sign-in`}>Sign in</a>
          <a className="header-create" href={`${basePath}/sign-up`}>Create account</a>
        </div>
      </header>
      <main className="welcome-main">
        <section className="hero-copy">
          <span className="category-pill">Device Security Intelligence</span>
          <h1 className="hero-title">Uncover hidden access.<span>Secure your devices.</span></h1>
          <p className="hero-description">
            Review browser-visible signals and guided security questions to organize potential concerns. This page does not inspect device processes, analyze network streams, or monitor activity continuously.
          </p>
          <div className="hero-actions">
            <a className="action-primary" href={`${basePath}/sign-up`}>
              Get started
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </a>
            <a className="action-secondary" href={`${basePath}/sign-in`}>Sign in to your account</a>
          </div>
          <p className="hero-footnote">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2.4 16.5 5v4.3c0 4.2-2.8 7-6.5 8.3-3.7-1.3-6.5-4.1-6.5-8.3V5L10 2.4Z" stroke="currentColor" strokeWidth="1.3" /><path d="m7 10 2 2 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Account access is handled by Clerk. Audit answers and reports stay in this browser; they are not uploaded as part of this review.
          </p>
        </section>
        <aside className="integrity-card" aria-label="Integrity overview">
          <div className="integrity-top">
            <div><div className="integrity-kicker">System integrity</div><h2 className="integrity-title">Diagnostic Capabilities</h2></div>
            <span className="local-badge">Browser-local review</span>
          </div>
          <div className="feature-list">
            <div className="feature-row">
              <FeatureIcon kind="shield" />
              <div><h3 className="feature-name">Background Process Integrity</h3><p className="feature-copy">Guided self-review only; this page cannot inspect running system processes or installed software.</p></div>
            </div>
            <div className="feature-row">
              <FeatureIcon kind="stream" />
              <div><h3 className="feature-name">Active Data Streams</h3><p className="feature-copy">Browser-visible context only; device-level connections and network traffic are not inspected.</p></div>
            </div>
            <div className="feature-row">
              <FeatureIcon kind="display" />
              <div><h3 className="feature-name">Remote Mirroring</h3><p className="feature-copy">Guided questions organize observations but cannot detect active mirroring or overlays.</p></div>
            </div>
          </div>
          <div className="card-reassurance">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2.4 16.5 5v4.3c0 4.2-2.8 7-6.5 8.3-3.7-1.3-6.5-4.1-6.5-8.3V5L10 2.4Z" stroke="currentColor" strokeWidth="1.3" /><path d="m7 10 2 2 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span>No continuous monitoring or remote scan. Local checks run only when selected, and findings are informational—not proof of device health.</span>
          </div>
        </aside>
      </main>
      <footer className="welcome-footer"><span>AURARISE CYBER DEFENSE / PRIVATE BY DESIGN</span><span>Browser-visible signals · Self-reported answers · Stored locally</span></footer>
    </div>
  );
}

function HomeRoute() {
  return (
    <>
      <Show when="signed-in"><Redirect to="/dashboard" /></Show>
      <Show when="signed-out"><WelcomePage /></Show>
    </>
  );
}

function SignInPage() {
  return <div className="auth-shell"><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} forceRedirectUrl={`${basePath}/dashboard`} /></div>;
}

function SignUpPage() {
  return <div className="auth-shell"><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} forceRedirectUrl={`${basePath}/dashboard`} /></div>;
}

function DashboardRoute() {
  const { signOut } = useClerk();
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "aurarise:signout") {
        void signOut({ redirectUrl: basePath || "/" });
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [signOut]);

  return (
    <>
      <Show when="signed-in"><iframe className="dashboard-frame" title="AuraRise Cyber Defense security self-check" src={`${basePath}/dashboard-content.html`} /></Show>
      <Show when="signed-out"><Redirect to="/" /></Show>
    </>
  );
}

function ClerkRouter() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      signInFallbackRedirectUrl={`${basePath}/dashboard`}
      signUpFallbackRedirectUrl={`${basePath}/dashboard`}
      localization={{
        signIn: { start: { title: "Welcome back", subtitle: "Sign in to your private security review" } },
        signUp: { start: { title: "Create your account", subtitle: "Your browser-local review starts here" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <Switch>
        <Route path="/" component={HomeRoute} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/dashboard" component={DashboardRoute} />
        <Route><Redirect to="/" /></Route>
      </Switch>
    </ClerkProvider>
  );
}

function App() {
  return <WouterRouter base={basePath}><ClerkRouter /></WouterRouter>;
}

export default App;
