import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ArrowLeftRight, BarChart3, CalendarRange, FileSpreadsheet, LayoutDashboard, Lightbulb, LogOut, MessageSquareText, Package, Pencil, PieChart, SlidersHorizontal, TrendingUpDown, UserRoundSearch, Upload, Users, type LucideIcon } from "lucide-react";
import type { UploadedDataset } from "@/api/datasets";
import RenameForm from "@/components/RenameForm";
import { useAuth } from "@/hooks/useAuth";
import { datasetLabel } from "@/lib/datasets";

const MAX_FILES = 4;

// In page order: the highlighted section is the last one scrolled past.
const SECTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "period-comparison", label: "Compare periods", icon: ArrowLeftRight },
  { id: "what-if", label: "What if…", icon: SlidersHorizontal },
  { id: "unusual-days", label: "Unusual days", icon: TrendingUpDown },
  { id: "insights", label: "Insights", icon: Lightbulb },
  { id: "product-charts", label: "Products", icon: Package },
  { id: "agent-performance", label: "Sales agents", icon: Users },
  { id: "win-back", label: "Win back customers", icon: UserRoundSearch },
  { id: "sales-patterns", label: "Days & months", icon: CalendarRange },
  { id: "sales-breakdowns", label: "Category, location & payment", icon: PieChart },
];

const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

function scrollToSection(id: string) {
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  if (id === "overview") window.scrollTo({ top: 0, behavior });
  else document.getElementById(id)?.scrollIntoView({ behavior, block: "start" });
}

function useCurrentSection(isEnabled: boolean) {
  const [current, setCurrent] = useState(SECTIONS[0].id);
  // The last sections can't reach the top of the page, so a chosen one stays
  // highlighted until the person scrolls by themselves.
  const isChosen = useRef(false);

  useEffect(() => {
    if (!isEnabled) return;
    isChosen.current = false;
    const release = () => { isChosen.current = false; };
    const releaseEvents = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    const update = () => {
      if (isChosen.current) return;
      const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = SECTIONS.filter(({ id }) => {
        const element = document.getElementById(id);
        return element && (atBottom || element.getBoundingClientRect().top < window.innerHeight * 0.3);
      });
      setCurrent(passed.at(-1)?.id ?? SECTIONS[0].id);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    releaseEvents.forEach((name) => window.addEventListener(name, release, { passive: true }));
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      releaseEvents.forEach((name) => window.removeEventListener(name, release));
    };
  }, [isEnabled]);

  function choose(id: string) {
    isChosen.current = true;
    setCurrent(id);
  }

  return [current, choose] as const;
}

function visibleFiles(datasets: UploadedDataset[], currentId?: string) {
  const usable = datasets.filter((d) => d.status === "cleaned" ? (d.row_count_clean ?? 0) > 0 : d.status === "uploaded" || d.status === "mapping_pending");
  const recent = usable.slice(0, MAX_FILES);
  const current = usable.find((d) => d.id === currentId);
  // An older file that is open stays listed, so it is always clear where you are.
  return { files: current && !recent.includes(current) ? [...recent.slice(0, -1), current] : recent, total: usable.length };
}

interface Props {
  datasets: UploadedDataset[] | null;
  loadFailed: boolean;
  currentId?: string;
  isDashboard: boolean;
  isDashboardReady: boolean;
  onRename: (dataset: UploadedDataset, name: string) => Promise<void>;
  onNavigate: () => void;
}

export default function Sidebar({ datasets, loadFailed, currentId, isDashboard, isDashboardReady, onRename, onNavigate }: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [currentSection, chooseSection] = useCurrentSection(isDashboardReady);
  const { files, total } = visibleFiles(datasets ?? [], currentId);

  function openSection(id: string) {
    onNavigate();
    chooseSection(id);
    scrollToSection(id);
  }

  function askQuestion() {
    onNavigate();
    document.getElementById("ask-your-data")?.scrollIntoView({ behavior: "auto", block: "center" });
    document.getElementById("sales-query")?.focus({ preventScroll: true });
  }

  return (
    <aside className="app-sidebar" aria-label="SalesScope navigation">
      <Link className="app-brand" to="/dashboard" onClick={onNavigate} aria-label="SalesScope dashboard">
        <span className="app-brand-mark" aria-hidden="true"><BarChart3 size={19} strokeWidth={2.4} /></span>
        <span className="app-brand-name">salescope<span>.</span><small>Retail analytics</small></span>
      </Link>

      <Link className="sidebar-import" to="/upload" onClick={onNavigate}><Upload size={16} />Import sales</Link>

      <div className="sidebar-scroll">
        <nav aria-labelledby="sidebar-files">
          <p className="app-nav-label" id="sidebar-files">Your sales files</p>
          {files.length > 0 ? <ul className="app-nav">
            {files.map((file) => {
              const isReady = file.status === "cleaned";
              const count = isReady ? file.row_count_clean : null;
              if (renamingId === file.id) return <li key={file.id}><RenameForm dataset={file} onRename={onRename} onClose={() => setRenamingId(null)} /></li>;
              return <li key={file.id} className="file-row">
                <NavLink to={isReady ? `/dashboard/${file.id}` : `/datasets/${file.id}/mapping`} title={file.original_filename} className={({ isActive }) => `app-nav-link file-link${isActive ? " is-active" : ""}`} onClick={onNavigate}>
                  <FileSpreadsheet size={17} strokeWidth={1.9} />
                  <span><strong>{datasetLabel(file)}</strong><small>{isReady ? `${count?.toLocaleString("en-IN")} ${count === 1 ? "sale" : "sales"} · ${shortDate.format(new Date(file.uploaded_at))}` : <em>Finish setup</em>}</small></span>
                </NavLink>
                <button type="button" className="file-rename" aria-label={`Rename ${datasetLabel(file)}`} title="Rename" onClick={() => setRenamingId(file.id)}><Pencil size={14} /></button>
              </li>;
            })}
          </ul> : <p className="sidebar-note">{loadFailed ? "Couldn't load your files." : datasets ? "Files you import will appear here." : "Loading…"}</p>}
          {total > files.length && <Link className="sidebar-more" to="/upload" onClick={onNavigate}>View all {total} files</Link>}
        </nav>

        {isDashboard && <nav aria-labelledby="sidebar-sections">
          <p className="app-nav-label" id="sidebar-sections">On this dashboard</p>
          <ul className="app-nav">
            {SECTIONS.map(({ id, label, icon: Icon }) => <li key={id}>
              <button type="button" disabled={!isDashboardReady} className={`app-nav-link section-link${isDashboardReady && currentSection === id ? " is-current" : ""}`} aria-current={isDashboardReady && currentSection === id ? "location" : undefined} onClick={() => openSection(id)}><Icon size={16} strokeWidth={1.9} /><span>{label}</span></button>
            </li>)}
            <li><button type="button" disabled={!isDashboardReady} className="app-nav-link section-link" onClick={askQuestion}><MessageSquareText size={16} strokeWidth={1.9} /><span>Ask a question</span></button></li>
          </ul>
        </nav>}
      </div>

      <div className="sidebar-account">
        <span><strong>{user?.shop_name || "Your store"}</strong><small title={user?.email}>{user?.email}</small></span>
        <button type="button" aria-label="Log out" title="Log out" onClick={() => { logout(); navigate("/login"); }}><LogOut size={17} /></button>
      </div>
    </aside>
  );
}
