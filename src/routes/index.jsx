import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef } from "react";
import { getCashAppPage, lookupCashAppNameFn } from "@/lib/server-fns";
import appCss from "@/lib/cash-app.css?raw";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Nemzin Apa" }] }),
  loader: () => getCashAppPage(),
  component: CashAppPage,
});

const BOOT_KEY = "cashapp-page-script";

function splitPage(html) {
  return {
    body: (html.match(/<body>([\s\S]*?)<script>/) || [])[1] || "",
    script: (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || "",
  };
}

function CashAppPage() {
  const html = Route.useLoaderData();
  const { body, script } = useMemo(() => splitPage(html || ""), [html]);
  const hostRef = useRef(null);

  // The page's own script asks the server for a cashtag's name through this.
  useEffect(() => {
    window.__cashappName = (tag) => lookupCashAppNameFn({ data: { tag } });
    return () => {
      delete window.__cashappName;
    };
  }, []);

  useEffect(() => {
    if (!script) return;
    // The page boots once per document, so an edited page has to reload to run the new code.
    let stored = null;
    try {
      stored = sessionStorage.getItem(BOOT_KEY);
      sessionStorage.setItem(BOOT_KEY, script);
    } catch {
      stored = script;
    }
    if (stored && stored !== script) {
      window.location.reload();
      return;
    }
    const host = hostRef.current;
    if (!host || host.dataset.booted === "1") return;
    host.dataset.booted = "1";
    const element = document.createElement("script");
    element.textContent = script;
    document.body.appendChild(element);
  }, [script]);

  // The status bar follows the screen underneath it: green on the pay keypad, white elsewhere.
  useEffect(() => {
    const setTheme = (color) => {
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "theme-color");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", color);
    };
    const update = () => {
      const app = document.getElementById("app");
      const screen = app && app.firstElementChild;
      const green = !!screen && screen.classList.contains("payg");
      const overlay = app && app.querySelector(".rvsheet,.rpsheet,.succg,.rc");
      setTheme(green && !overlay ? "#5CE23A" : "#FFFFFF");
    };
    update();
    const app = document.getElementById("app");
    if (!app) return;
    const observer = new MutationObserver(update);
    observer.observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [script]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: appCss }} />
      <div
        ref={hostRef}
        className="fixed inset-0 w-full overflow-hidden"
        dangerouslySetInnerHTML={{ __html: body }}
      />
    </>
  );
}