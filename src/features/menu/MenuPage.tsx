import { useApp } from "@/shared/lib/app-state";
import { menuItemOff } from "./api";
import { useMainMenu } from "./mainMenu";
import { splitTitle } from "@/shared/lib/titles";
import { PageHead } from "@/shared/ui/PageHead";
import { MenuTiles } from "./MenuTiles";
import type { Section } from "./types";

export function MenuPage({ section }: { section: Section }) {
  const app = useApp();
  const mainMenu = useMainMenu(app.session).menu;
  const [titleCode, name] = splitTitle(section.title);
  const code = titleCode || section.to, title = name || section.cap;
  const groups = section.groups.map(g => ({ name: g.name, list: g.list.filter(it => !it.dis && !menuItemOff(section.cap, it.label, app.session, section.to, mainMenu?.passDown)).map(it => ({
    label: it.label, i: it.i, open: it.key ? () => app.open({ kind: "screen", key: it.key!, label: it.label }) : undefined })) })).filter(g => g.list.length);
  return <><PageHead title={title} code={code} ver="V.DEC.13.17" /><MenuTiles groups={groups} /></>;
}
