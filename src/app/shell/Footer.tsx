/* The line under every page (the old MRSDesktop-en_US.jsp), as the reference draws it (.mm-foot): server, database, the
 * Yard / TMZ buttons (each opens that yard's Daily Yard Track Inventory) and the Maris Print, ColdFusion and FAQ links. */
import { useApp } from "@/shared/lib/app-state";
import { QUICK } from "./quick";

/** button caption -> yard and the title the reference gives it */
const YARDS: [string, string, string][] = [["CY", "CY", "Concord"], ["DY", "DY", "Daly City"], ["HY", "HY", "Hayward"], ["RY", "RY", "Richmond"],
  ["L30", "DP", "Dublin/Pleasanton"], ["W40", "MB", "Millbrae"], ["S50", "BS", "Berryessa/North San Jose"], ["C80", "PB", "Pittsburg Baypoint"]];

export function Footer() {
  const app = useApp();
  // the inventory, Print and ColdFusion pages replace a web page already in front instead of stacking on it
  const web = (page: Parameters<typeof app.go>[0]) => {
    const i = app.stack.findIndex(p => p.kind === "screen" && p.key.startsWith("web:"));
    if (i > 0) app.backTo(i - 1);
    app.open(page);
  };
  return (
    <div className="mm-foot no-print">
      <span><b>Server: plmars01v</b></span><span><b>DB: BRMRSP</b></span>
      <span className="mm-yards"><b>Yard/TMZ:</b>
        {YARDS.map(([t, y, city]) => <button key={t} data-y={y} title={`${city} Daily Yard Track Inventory`} onClick={() => web({ kind: "screen", key: "web:inv", label: "Yard Track Inventory", yard: y })}>{t}</button>)}
      </span>
      <a data-l="print" onClick={() => web(QUICK[1].page)}>Maris Print</a>
      <a data-l="cf" onClick={() => web(QUICK[2].page)}>ColdFusion Report</a>
      <a data-l="faq" onClick={() => app.toast("Maris FAQ – lmwmx01v.adm.bart.gov/maris/faq/ (the FAQ pages are not in the project files).")}>Maris FAQ</a>
    </div>
  );
}
