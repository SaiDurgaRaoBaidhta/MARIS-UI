/* The System Wide Map flat (2D): the BART line map as the AS-IS screen draws it (reference Screens.systemWide), in its own
 * 1840 x 1580 units: the five lines, every station with its name, and a label box over each yard it draws. */
import { YARDS, type YardCount } from "./geography";
import { YardLabel } from "./YardLabel";

const W = 1840, H = 1580;
const LINE = { y: "#f2cf3a", o: "#e2822e", r: "#d63b2c", g: "#3f9b45", b: "#3b86d6" };
/** [colour, path, width] */
const PATHS: [string, string, number?][] = [
  [LINE.y, "M855,700 C900,672 980,650 1083,626 C1180,606 1270,600 1325,556 C1390,500 1400,420 1447,318 C1490,226 1560,150 1647,148"],
  [LINE.o, "M398,418 C520,440 700,488 800,545 C872,586 895,624 890,672"],
  [LINE.r, "M552,892 L520,904"], [LINE.y, "M556,888 L600,868"],
  [LINE.r, "M285,1008 C200,1080 150,1190 166,1300 C182,1410 262,1470 400,1472 L990,1472"], [LINE.r, "M855,1472 L855,1302"],
  [LINE.g, "M855,930 L1660,1515"],
  [LINE.b, "M1205,1175 C1300,1186 1420,1186 1470,1132 C1520,1076 1574,1040 1648,1045"],
  [LINE.g, "M792,1000 L930,1000", 6],
];
/** [name, dot x, dot y, label x, label y, label anchor] */
const ST: [string, number, number, number, number, "start" | "middle" | "end"][] = [
  ["Pittsburg / Bay Point", 1647, 148, 1540, 145, "end"], ["North Concord / Martinez", 1517, 212, 1465, 210, "end"], ["Concord", 1447, 318, 1487, 322, "start"],
  ["Pleasant Hill", 1400, 438, 1433, 453, "start"], ["Walnut Creek", 1325, 556, 1370, 570, "start"], ["Lafayette", 1213, 605, 1235, 646, "start"],
  ["Orinda", 1083, 626, 1105, 666, "start"], ["Rockridge", 975, 652, 992, 695, "start"],
  ["Richmond", 398, 418, 365, 415, "end"], ["El Cerrito Del Norte", 470, 433, 372, 358, "start"], ["El Cerrito Plaza", 538, 452, 538, 407, "start"],
  ["North Berkeley", 630, 481, 681, 452, "start"], ["Downtown Berkeley", 731, 516, 797, 507, "start"], ["Ashby", 827, 567, 888, 563, "start"],
  ["19th St. Oakland", 800, 750, 772, 710, "end"], ["12th St. Oakland City Center", 750, 793, 702, 766, "end"], ["West Oakland", 553, 890, 527, 847, "end"],
  ["Embarcadero", 245, 1048, 300, 1057, "start"], ["Montgomery St.", 210, 1097, 253, 1104, "start"], ["Powell St.", 180, 1157, 223, 1159, "start"],
  ["Civic Center", 163, 1205, 215, 1212, "start"], ["16th St. Mission", 163, 1262, 205, 1267, "start"], ["24th St. Mission", 170, 1310, 217, 1316, "start"],
  ["Glen Park", 197, 1367, 245, 1362, "start"], ["Balboa Park", 248, 1420, 293, 1407, "start"],
  ["Colma", 490, 1472, 480, 1534, "middle"], ["S. S F", 598, 1472, 598, 1534, "middle"], ["San Bruno", 786, 1472, 786, 1538, "middle"],
  ["Millbrae", 951, 1472, 970, 1538, "middle"], ["SFO", 855, 1303, 862, 1248, "middle"],
  ["Lake Merritt", 910, 968, 937, 928, "start"], ["Fruitvale", 966, 1008, 1010, 981, "start"], ["Coliseum", 1040, 1060, 1081, 1033, "start"],
  ["San Leandro", 1110, 1110, 1148, 1086, "start"], ["Hayward", 1295, 1248, 1265, 1288, "end"], ["South Hayward", 1397, 1322, 1365, 1360, "end"],
  ["Union City", 1522, 1413, 1490, 1451, "end"], ["Fremont", 1658, 1513, 1585, 1547, "end"],
  ["Castro Valley", 1450, 1162, 1452, 1214, "start"], ["Dublin / Pleasanton", 1648, 1045, 1660, 993, "end"],
];

export function SystemWideMap2D({ yards, onOpen }: { yards: YardCount[]; onOpen: (code: string) => void }) {
  return (
    <div className="sw2d-fit relative mx-auto h-full max-h-full w-full" style={{ aspectRatio: `${W} / ${H}`, maxWidth: `calc((100vh - 220px) * ${W / H})` }} data-testid="system-wide-2d">
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" role="img" aria-label="BART system wide line map">
        {PATHS.map(([c, d, w], i) => <path key={i} d={d} fill="none" stroke={c} strokeWidth={w ?? 24} strokeLinecap="round" strokeLinejoin="round" />)}
        {ST.map(([n, x, y, lx, ly, a]) => (
          <g key={n}>
            <circle cx={x} cy={y} r={9} fill="#141a22" stroke="#fff" strokeWidth={4} />
            <text x={lx} y={ly} textAnchor={a} fontSize={44} fontWeight={600} fill="currentColor" className="text-slate-800 dark:text-[#c9d6e3]">
              {n === "Castro Valley" ? ["Castro", "Valley"].map((t, i) => <tspan key={t} x={lx} dy={i ? 52 : 0}>{t}</tspan>) : n}
            </text>
          </g>))}
      </svg>
      {yards.map(y => {
        const at = YARDS.find(s => s.code === y.code)?.flat;
        return at && <YardLabel key={y.code} yard={y} onOpen={onOpen} style={{ left: `${at[0] / W * 100}%`, top: `${(at[1] - 40) / H * 100}%`, fontSize: "clamp(8px, 1vw, 12px)" }} />;
      })}
    </div>
  );
}
