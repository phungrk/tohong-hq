// T-275 (ADR-182): nhập phần dựng twin dùng chung của bể (eval/invariants/planner/vendor/_twin.mjs) theo đường đi lên tới scripts/gate.py (ADR-070).
import { existsSync as ex } from "fs"; import { fileURLToPath as f, pathToFileURL as u } from "url"; import p from "path";
let hq = p.dirname(f(import.meta.url)); while (!ex(p.join(hq, "scripts", "gate.py")) && p.dirname(hq) !== hq) hq = p.dirname(hq);
export const { makeTwins } = await import(u(p.join(hq, "eval", "invariants", "planner", "vendor", "_twin.mjs")).href);
