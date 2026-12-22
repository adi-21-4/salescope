import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { listDatasets, renameDataset as saveName, type UploadedDataset } from "@/api/datasets";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/hooks/useAuth";
import type { Workspace } from "@/hooks/useWorkspace";
import { datasetLabel } from "@/lib/datasets";

export default function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const [isDashboardReady, setIsDashboardReady] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [datasets, setDatasets] = useState<UploadedDataset[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const latestRequest = useRef(0);
  const refreshDatasets = useCallback(() => {
    const request = ++latestRequest.current;
    const isLatest = () => request === latestRequest.current;
    listDatasets()
      .then((list) => { if (isLatest()) { setDatasets(list); setLoadFailed(false); } })
      .catch(() => { if (isLatest()) setLoadFailed(true); });
  }, []);

  // Moving between pages is when the list can change (a file was imported or set up).
  useEffect(refreshDatasets, [pathname, refreshDatasets]);

  const renameDataset = useCallback(async (dataset: UploadedDataset, name: string) => {
    const renamed = await saveName(dataset.id, name);
    latestRequest.current += 1; // a list requested before the rename would bring the old name back
    setDatasets((list) => list?.map((d) => d.id === renamed.id ? renamed : d) ?? null);
  }, []);

  // Opening another file or page starts at its top; Back keeps the browser's position.
  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  const [, page, currentId] = pathname.match(/^\/(dashboard|datasets)\/([^/]+)/) ?? [];
  const currentDataset = datasets?.find((d) => d.id === currentId);
  const pageTitle = currentDataset ? datasetLabel(currentDataset) : pathname === "/upload" ? "Import sales" : "Dashboard";

  const workspace: Workspace = { datasets, loadFailed, refreshDatasets, renameDataset, setIsDashboardReady };

  return (
    <div className={`app-shell${mobileNavOpen ? " app-shell--nav-open" : ""}`}>
      <a className="skip-to-content" href="#workspace-main">Skip to content</a>
      <Sidebar datasets={datasets} loadFailed={loadFailed} currentId={currentId} isDashboard={page === "dashboard"} isDashboardReady={isDashboardReady} onRename={renameDataset} onNavigate={() => setMobileNavOpen(false)} />

      <button className="mobile-scrim" type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} tabIndex={mobileNavOpen ? 0 : -1} />

      <div className="app-workspace">
        <header className="app-topbar">
          <button className="mobile-nav-toggle" type="button" aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen((open) => !open)}>
            {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <div className="topbar-context"><span>{user?.shop_name || "Your store"}</span><span className="context-separator">/</span><strong title={currentDataset?.original_filename}>{pageTitle}</strong></div>
        </header>
        <main className="app-main" id="workspace-main"><Outlet context={workspace} /></main>
      </div>
    </div>
  );
}
