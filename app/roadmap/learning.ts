export type Interval = [number, number];
export type Progress = {
  resource_id: string;
  status: "not_started" | "in_progress" | "completed";
  watched_percentage: number;
  watched_intervals: Interval[];
  duration_ms: number | null;
  validation_method: string | null;
};
export type Resource = {
  id: string; title: string; resource_type: string | null; description: string | null;
  url: string | null; sort_order: number;
};

// Seed sort_order reflects insertion batches. Put foundations before applications.
const sequences: Record<string, number[][]> = {
  "Frontend Developer": [[1,6,5],[8,2,7],[3,4,9]],
  "Backend Developer": [[1,2,6],[3,5,4],[8,7,9]],
  "Data Analyst": [[1,2],[6,3,4],[8,7,9]],
  "UI/UX Designer": [[1,6,8],[2,5,7],[3,4,9]],
  "DevOps Engineer": [[1,5,6],[2,7,3],[8,4,9]],
  "AI/ML Engineer": [[1,7,3],[8,2,5],[4,6,9]],
};

export function stages(career: string, resources: Resource[]) {
  const sequence = sequences[career];
  const groups: Resource[][] = [[],[],[]];
  resources.forEach((r,i) => {
    const stage = sequence?.findIndex(group => group.includes(r.sort_order)) ?? -1;
    groups[stage < 0 ? Math.floor(i*3/resources.length) : stage].push(r);
  });
  return groups.map((group,i) => group.sort((a,b) => {
    const rank = (r: Resource) => sequence?.[i].indexOf(r.sort_order) ?? -1;
    return (rank(a)<0 ? Infinity : rank(a)) - (rank(b)<0 ? Infinity : rank(b));
  }));
}

// Channel and playlist URLs stay available as supplementary links.
const lessons: Record<string, [string,string]> = {
  javascriptmastery: ["b9eMGE7QtTk","React fundamentals"],
  TraversyMedia: ["fBNz5xF-Kx4","Node.js crash course"],
  AlexTheAnalyst: ["RSlqWnP-Dy8","SQL basics"],
  JesseShowalter: ["FTFaQWZBqQ8","Figma for beginners"],
  TechWorldwithNana: ["3c-iBn73dDE","Docker tutorial"],
  AndrejKarpathy: ["VMj-3S1tku0","Building micrograd"],
  PLQnljOFTspQUNnO4p00ua_C5mKTfldiYT: ["iYM2zFP3Zn0","APIs for beginners"],
  "PLUaB-1hjhk8FE_XZ87vPPSfHqb6OcM0cF": ["4UltKCnnnTA","Data cleaning in SQL"],
  PL2zq7klxX5ASFejJj80ob9ZAnBHdz5O1t: ["T5pRlIbr6gg","Data analysis with Python"],
  PL0lNJEnwfVVOQ8qKmLoT7tLdTDKhEDzmG: ["Ewj85eIda74","Colour in UI design"],
  PLWKjhJtqVAbkzvvpY12KkfiIGso9A_Ixs: ["s_o8dwzRlu4","Kubernetes tutorial"],
  PLQVvvaa0QuDfKTOs3Keq_kaG2P55YRn5v: ["i_LwzRVP7bg","Machine learning with Python"],
};

// Planning estimates until the player reports the actual runtime.
const videoMinutes: Record<string,number> = {
  b9eMGE7QtTk: 80, "fBNz5xF-Kx4": 90, "RSlqWnP-Dy8": 10, FTFaQWZBqQ8: 85,
  "3c-iBn73dDE": 180, "VMj-3S1tku0": 150, iYM2zFP3Zn0: 120, "4UltKCnnnTA": 40,
  T5pRlIbr6gg: 270, Ewj85eIda74: 20, s_o8dwzRlu4: 240, i_LwzRVP7bg: 15,
  mU6anWqZJcc: 120, fYq5PXgSsbE: 15, "0sOvCWFmrtA": 1140, c9Wg6Cb_YlU: 60,
  j5Zsa_eOXeY: 180, V_xro1bcAuA: 1500,
};

export function metadata(r: Resource) {
  let url: URL | undefined;
  try { url = new URL(r.url ?? ""); } catch { /* Imported resource without a link */ }
  const source = url?.hostname.replace(/^www\./,"") || "ElevateU";
  const video = /(^|\.)(youtube(-nocookie)?\.com|youtu\.be)$/.test(source);
  const key = url?.searchParams.get("list") || url?.pathname.split("/").filter(Boolean).pop() || "";
  const lesson = video && Object.hasOwn(lessons,key) ? lessons[key] : undefined;
  const id = lesson?.[0] ?? url?.searchParams.get("v") ?? key;
  const estimate = /project/i.test(r.resource_type ?? "") ? "2–4 hours" :
    /full course/i.test(r.resource_type ?? "") ? "4+ hours" : "30–60 min";
  return { source: video ? "YouTube" : source, video, lesson: lesson?.[1],
    videoId: video && /^[\w-]{11}$/.test(id) ? id : "",
    duration: video ? (videoMinutes[id] ?? 30)+" min estimated" : estimate + " estimated" };
}

export type Anchor = { time: number; wall: number };
export function playbackInterval(previous: Anchor, current: Anchor, rate: number): Interval | null {
  const elapsed = current.wall-previous.wall;
  const delta = current.time-previous.time;
  // Reject seeks, reverse movement and gaps in timer delivery.
  if (elapsed<=0 || elapsed>=1800 || delta<=0 || delta>elapsed*rate+150) return null;
  return [previous.time,current.time];
}

export function mergeIntervals(intervals: Interval[]): Interval[] {
  const merged: Interval[] = [];
  for (const [start,end] of [...intervals].sort((a,b) => a[0]-b[0])) {
    const last = merged[merged.length-1];
    if (last && start <= last[1]) last[1] = Math.max(last[1],end);
    else merged.push([start,end]);
  }
  return merged;
}

export type Change = { p_intervals?: Interval[]; p_duration?: number; p_ended?: boolean; p_quiz?: boolean; p_answers?: number[] };
export type Result = { progress: Progress; questions: string[][]; score: number | null };
export type Save = (change: Change) => Promise<Result | null>;
