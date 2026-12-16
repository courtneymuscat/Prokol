import type { Metadata, Viewport } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import InstallPrompt from "@/app/components/InstallPrompt";
import ServiceWorkerRegistration from "@/app/components/ServiceWorkerRegistration";
import ClientBottomNav from "@/app/components/ClientBottomNav";
import PushSetup from "@/app/components/PushSetup";
import AppRefresh from "@/app/components/AppRefresh";
import UnsupportedBrowserNotice from "@/app/components/UnsupportedBrowserNotice";
import { BrandingProvider } from "@/app/components/BrandingProvider";
import { getBrandingFromHeaders, DEFAULT_BRANDING, brandColourOverrideCss } from "@/lib/branding";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

// Resolves the minimum profile fields the bottom nav needs to render the
// correct tab set on the very first paint. Returns nulls for logged-out
// requests so the layout still works on public routes.
async function loadNavContext(): Promise<{ sex: string | null; tier: string | null }> {
  try {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { sex: null, tier: null }

    const [profileResult, coachRelResult] = await Promise.all([
      supabase
        .from('profiles')
        .select('sex, subscription_tier')
        .eq('id', session.user.id)
        .single(),
      supabase
        .from('coach_clients')
        .select('id')
        .eq('client_id', session.user.id)
        .eq('status', 'active')
        .maybeSingle(),
    ])
    const profile = profileResult.data as { sex: string | null; subscription_tier: string | null } | null
    // An active coach relationship beats the stored tier — profiles can lag
    // behind seat assignment briefly.
    const tier = coachRelResult.data ? 'coached' : (profile?.subscription_tier ?? null)
    return { sex: profile?.sex ?? null, tier }
  } catch {
    return { sex: null, tier: null }
  }
}

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers()
  const branding = getBrandingFromHeaders(headersList)
  return {
    title: branding.appName,
    description: `Track your nutrition and progress with ${branding.appName}`,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      // This is what iOS's "Add to Home Screen" name field actually reads.
      // Used to also be hand-written as a <meta> tag directly in the root
      // layout's JSX <head> below — a duplicate of this same tag, which is
      // exactly the kind of conflict that silently dropped the white-label
      // favicon link in this same file (see the icons comment below). Moved
      // fully into the Metadata API so there's only ever one copy.
      title: branding.appName,
    },
    icons: {
      // Also used to be a hand-written <link> in the JSX <head> — same
      // duplicate-tag issue, this time dropping org branding from both the
      // browser-tab favicon and the home-screen icon depending on which
      // copy won the merge.
      icon: branding.faviconUrl ?? '/icons/prokol-icon.svg',
      apple: branding.appIconUrl ?? branding.faviconUrl ?? '/icons/icon-180.png',
    },
    openGraph: {
      title: branding.appName,
    },
  }
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

// Deliberately ES5 — this has to parse and run on browsers too old to
// execute the app bundle at all, so no arrow functions, let/const or
// template literals.
//
// It deliberately does NOT fire on a timer. The app failing to start and the
// app merely being slow look identical after N seconds, and telling someone
// on poor gym wifi that their browser is obsolete is worse than saying
// nothing. So it only speaks up when it has real evidence:
//   1. a feature the framework requires is genuinely absent, or
//   2. a script actually errored and React still hasn't reported in.
const BROWSER_GUARD = `(function(){try{
var shown=false;
function show(reason){
  if(shown||window.__prokolReady||!document.body)return;
  shown=true;
  var d=document.createElement('div');
  d.id='prokol-unsupported-browser';
  d.setAttribute('data-reason',reason);
  d.setAttribute('style','position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#7f1d1d;color:#fff;padding:14px 16px;font:14px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif');
  d.innerHTML='<button aria-label="Dismiss" style="position:absolute;top:8px;right:10px;background:none;border:0;color:#fff;font-size:20px;line-height:1;padding:4px" onclick="this.parentNode.parentNode.removeChild(this.parentNode)">&times;</button><b>This browser is out of date</b><br>Prokol needs a newer browser to run. Please update your device software, or open this page in the latest Chrome. Your details will not save until then.';
  document.body.appendChild(d);
}
function ready(){
  if(typeof Object.hasOwn!=='function'||typeof Array.prototype.at!=='function'){show('missing-feature');}
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',ready);}else{ready();}
window.addEventListener('error',function(ev){
  var fromScript=ev&&ev.target&&ev.target.tagName==='SCRIPT';
  var runtime=ev&&ev.message;
  if(!fromScript&&!runtime)return;
  setTimeout(function(){show('script-error');},5000);
},true);
}catch(e){}})();`

// Sender.net universal snippet, pasted as supplied (account d2d58c5d809041).
//
// Inline in the root layout's <head>, as the last thing before </head>,
// the same way BROWSER_GUARD above is injected into <body>. Nothing
// conditional wraps it, so it runs on every rendered page whether or not
// anyone is logged in.
//
// It runs exactly once per page view. The snippet also appears a second
// time in the served HTML inside a self.__next_f.push(...) tag — that is
// React's hydration payload carrying the tree as serialized data, not a
// second copy being executed. React matches the existing <script> node on
// hydration rather than re-creating it, and the root layout does not
// re-render on client-side navigation.
//
// next/script with "beforeInteractive" was the other option, and is what
// to reach for if this ever does need to run before hydration — but in the
// App Router it emits the tag at the end of <body>, not in <head>.
const SENDER_SCRIPT = `  (function (s, e, n, d, er) {    s['Sender'] = er;    s[er] = s[er] || function () {      (s[er].q = s[er].q || []).push(arguments)    }, s[er].l = 1 * new Date();    s[er].on = function(event, callback) {      s[er].listeners = s[er].listeners || {};      (s[er].listeners[event] = s[er].listeners[event] || []).push(callback);    };    var a = e.createElement(n),        m = e.getElementsByTagName(n)[0];    a.async = 1;    a.src = d;    m.parentNode.insertBefore(a, m)  })(window, document, 'script', 'https://cdn.sender.net/accounts_resources/universal.js', 'sender');  sender('d2d58c5d809041')`

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let branding = DEFAULT_BRANDING
  try {
    const headersList = await headers()
    branding = getBrandingFromHeaders(headersList)
  } catch {
    // headers() not available during static rendering — use defaults
  }

  const navContext = await loadNavContext()

  // --brand-primary/secondary/text alone only ever fed one page
  // (app/cheat-sheet/ClientCheatSheet.tsx) before today. The actual
  // app-wide accent — every button/badge/focus-ring Tailwind class styled
  // as "blue" (globals.css's "remap blue utilities → teal" block) — reads
  // --nc-primary and friends, hardcoded to Prokol's own teal, never tied to
  // an org's brand colour. brandColourOverrideCss (lib/branding.ts) is what
  // actually threads a white-labelled org's colour through to those tokens
  // too — deliberately gated on isWhiteLabel so an ordinary (non-white-
  // label) user's UI keeps the real Prokol teal untouched.
  const cssVars = `
    :root {
      --brand-primary: ${branding.brandColour};
      --brand-secondary: ${branding.brandColourSecondary};
      --brand-text: ${branding.brandColourText};
    }
    ${branding.isWhiteLabel ? brandColourOverrideCss(branding.brandColour) : ''}
  `.trim()

  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", inter.variable, "font-sans", geist.variable)}
    >
      <head>
        {/*
          Only the CSS custom properties live here now — everything else
          (icons, apple-mobile-web-app-title, etc.) moved into
          generateMetadata above. A hand-written <head> alongside the
          Metadata API's own output is exactly what caused the white-label
          favicon/title tags to silently lose to a duplicate before.
        */}
        <style dangerouslySetInnerHTML={{ __html: cssVars }} />
        <script dangerouslySetInnerHTML={{ __html: SENDER_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: BROWSER_GUARD }} />
        <noscript>
          <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 2147483647, background: '#7f1d1d', color: '#fff', padding: '14px 16px', font: '14px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif' }}>
            <b>JavaScript is turned off</b><br />
            Prokol needs JavaScript to run. Please enable it in your browser settings, then reload this page.
          </div>
        </noscript>
        <BrandingProvider branding={branding}>
          <UnsupportedBrowserNotice />
          {children}
          <ClientBottomNav initialSex={navContext.sex} initialTier={navContext.tier} />
          <PushSetup />
          <InstallPrompt />
          <ServiceWorkerRegistration />
          <AppRefresh />
        </BrandingProvider>
      </body>
    </html>
  );
}
