"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw, Route } from "lucide-react";
import { Nav } from "@/components/nav";
import { Modal } from "@/components/modal";
import { createClient } from "@/lib/supabase/client";
import { careers } from "@/lib/careers";
import { IntroVideo } from "@/components/intro-video";

import { metadata, stages, type Resource, type Progress, type Change, type Result } from "./learning";
import { Video } from "./player";
import { Quiz } from "./quiz";

export default function Roadmap() {
  const [career, setCareer] = useState("");
  const [recommended, setRecommended] = useState("");
  const [resources, setResources] = useState<Resource[]>([]);
  const [records, setRecords] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [switching, setSwitching] = useState(false);
  const [chosenCareer, setChosenCareer] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const [savingSwitch, setSavingSwitch] = useState(false);

  useEffect(() => {
    async function loadRoadmap() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { location.assign("/login"); return; }

      const { data: result, error: resultError } = await supabase.from("assessment_results")
        .select("recommended_career,active_career").eq("user_id", user.id).maybeSingle();
      // Older databases can have the recommendation before the active column
      // migration has been applied. Do not mistake a query error for no result.
      const legacy = resultError ? await supabase.from("assessment_results").select("recommended_career").eq("user_id", user.id).maybeSingle() : null;
      const { data: latestAttempt } = await supabase.from("assessment_submissions")
        .select("recommended_career").eq("user_id", user.id).not("recommended_career", "is", null)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();

      const latest = result?.recommended_career ?? legacy?.data?.recommended_career ?? latestAttempt?.recommended_career ?? "";
      const active = result?.active_career ?? result?.recommended_career ?? latest;
      if (resultError) setNotice("Your saved recommendation is shown as your pathway. Apply the career pathway migrations to enable switching and save the active pathway.");
      if (result && !result.active_career && active && !resultError) {
        const { error } = await supabase.from("assessment_results").update({ active_career: active }).eq("user_id", user.id);
        if (error) setNotice("Your assessment is saved, but the active pathway could not be updated. Please apply the latest Supabase migration.");
      }

      setCareer(active);
      setRecommended(latest);
      if (active) {
        const [catalog, history] = await Promise.all([
          supabase.from("roadmap_resources").select("id,title,resource_type,description,url,sort_order").eq("career_track", active).order("sort_order"),
          supabase.from("roadmap_progress").select("*").eq("user_id", user.id),
        ]);
        if (catalog.error || history.error) setNotice("Could not load your learning history. Refresh to try again.");
        else {
          setResources(catalog.data);
          setRecords(history.data);
        }
      }
      setLoading(false);
    }
    loadRoadmap();
  }, []);

  const pathwayNote = recommended && recommended !== career ? ` Your latest Career Match recommendation is ${recommended}.` : "";

  return <><Nav /><main className="page-shell"><div className="page-content">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">LEARNING ROADMAP</p><h1 className="page-title">Build skills with purpose.</h1></div>{career && <button onClick={() => { setSwitching(true); setChosenCareer(""); setSwitchError(""); }} className="button-secondary"><RefreshCw size={16} /> Switch Career Pathway</button>}</div>
    {loading ? <p className="mt-5 text-slate-600">Finding your personalised roadmap...</p> : !career ? <EmptyRoadmap /> : <ActiveRoadmap career={career} pathwayNote={pathwayNote} notice={notice} resources={resources} records={records} />}
  {switching && <SwitchDialog career={career} chosenCareer={chosenCareer} setChosenCareer={setChosenCareer} confirming={confirming} setConfirming={setConfirming} error={switchError} saving={savingSwitch} onClose={() => setSwitching(false)} onConfirm={async () => { if (!chosenCareer || savingSwitch) return; setSavingSwitch(true); setSwitchError(""); const { error } = await createClient().rpc("switch_active_career", { p_career: chosenCareer }); if (error) { setSwitchError(error.code === "PGRST202" || error.code === "42883" ? "Career switching is not yet set up in the database. Apply the Supabase migrations and try again. Your progress is unchanged." : "We could not switch your pathway. Your progress is unchanged. Please try again."); setSavingSwitch(false); return; } location.assign("/roadmap?switched=1"); }} />}
  </div></main></>;
}

function SwitchDialog({ career, chosenCareer, setChosenCareer, confirming, setConfirming, error, saving, onClose, onConfirm }: { career: string; chosenCareer: string; setChosenCareer: (value: string) => void; confirming: boolean; setConfirming: (value: boolean) => void; error: string; saving: boolean; onClose: () => void; onConfirm: () => void }) { return <Modal labelledBy="switch-title" onClose={onClose} closeDisabled={saving}><h2 id="switch-title" className="text-2xl font-black text-ink">Switch career pathway</h2>{!confirming ? <><p className="mt-3 leading-7 text-slate-600">Only one learning pathway can be active at a time. Selecting a new pathway permanently resets your current roadmap progress; it does not change your latest recommendation.</p><div className="mt-6 grid gap-3 sm:grid-cols-2">{careers.map((item) => <button key={item.slug} onClick={() => setChosenCareer(item.title)} aria-pressed={chosenCareer === item.title} className={`rounded-2xl border p-4 text-left font-bold ${chosenCareer === item.title ? "border-violet-600 bg-violet-50 text-violet-800" : "border-violet-100 text-ink hover:bg-violet-50"}`} disabled={item.title === career}>{item.title}{item.title === career && <span className="ml-2 text-xs text-slate-500">Current</span>}</button>)}</div><div className="mt-7 flex justify-end gap-3"><button onClick={onClose} className="button-secondary">Cancel</button><button disabled={!chosenCareer} onClick={() => setConfirming(true)} className="button-primary disabled:opacity-50">Continue</button></div></> : <><p className="mt-3 leading-7 text-slate-600">Switch to <strong>{chosenCareer}</strong>? This permanently resets the progress for {career}. Your recommendation and assessment history will not change.</p>{error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}<div className="mt-7 flex justify-end gap-3"><button disabled={saving} onClick={() => setConfirming(false)} className="button-secondary">Back</button><button disabled={saving} onClick={onConfirm} className="button-primary disabled:opacity-50">{saving ? "Switching..." : "Confirm switch"}</button></div></>}</Modal>; }

function EmptyRoadmap() { return <section className="card mt-8 p-7"><Route className="text-violet-700" /><h2 className="mt-4 text-xl font-black text-ink">Start with Career Match</h2><p className="mt-2 leading-7 text-slate-600">Complete the short assessment first, and we will build this page around the direction you choose.</p><Link href="/assessment" className="button-primary mt-5">Take Career Match</Link></section>; }
function ActiveRoadmap({ career, pathwayNote, notice, resources, records }: {
  career: string; pathwayNote: string; notice: string; resources: Resource[]; records: Progress[];
}) {
  const [history,setHistory] = useState<Record<string,Progress>>(() =>
    Object.fromEntries(records.map(row => [row.resource_id,row])));
  const [dialog,setDialog] = useState<{resource: Resource; mode: "video" | "quiz" | "fallback"}>();
  const [error,setError] = useState("");
  const pending = useRef(Promise.resolve());
  const completed = resources.filter(r => history[r.id]?.status==="completed").length;
  const started = resources.filter(r => history[r.id]?.status==="in_progress").length;
  const percent = resources.length ? Math.round(100*completed/resources.length) : 0;

  function save(resource: Resource, change: Change) {
    const request = pending.current.then(async (): Promise<Result | null> => {
      try {
        const {data,error} = await createClient().rpc("record_learning",{p_resource:resource.id,...change});
        if (error) throw error;
        const result = data as Result;
        setHistory(current => ({...current,[resource.id]:result.progress}));
        setError("");
        if (result.progress.status==="completed") {
          window.dispatchEvent(new Event("learning-progress"));
          try { localStorage.setItem("learning-progress",String(Date.now())); } catch { /* Storage disabled */ }
        }
        return result;
      } catch {
        setError("Could not save progress. Check your connection and retry. Make sure the roadmap migration is installed.");
        return null;
      }
    });
    pending.current = request.then(() => undefined);
    return request;
  }

  return <>
    <p className="page-lede">You are following the <b>{career}</b> pathway.{pathwayNote}</p>
    <IntroVideo key={career} career={career} />
    {notice && <p className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">{notice}</p>}
    {error && !dialog && <p role="alert" className="mt-4 text-red-600">{error}</p>}
    <section className="card mt-6 p-6 text-ink">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-black">Overall Learning Progress</h2>
        <strong className="text-3xl text-violet-700">{percent}%</strong>
      </div>
      <p className="text-sm text-slate-600">{completed} of {resources.length} resources completed</p>
      <div role="progressbar" aria-label="Overall learning progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="my-4 h-2 overflow-hidden rounded-full bg-violet-200">
        <div className="h-full rounded-full bg-violet-700 transition-all" style={{width:percent+"%"}} />
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-bold">
        <span>Completed · {completed}</span><span>In Progress · {started}</span>
        <span>Not Started · {resources.length-completed-started}</span>
      </div>
    </section>
    {!resources.length && !notice && <p className="page-lede">Learning resources for this pathway are being added.</p>}
    {stages(career,resources).map((group,i) => {
      const done = group.filter(r => history[r.id]?.status==="completed").length;
      return group.length>0 && <section key={i} className="mt-10">
        <div className="mb-4 flex flex-wrap items-center gap-3 text-ink">
          <h2 className="text-xl font-black">Stage 0{i+1} — {["Beginner","Intermediate","Advanced"][i]} · Priority {i+1}</h2>
          {done===group.length && <CheckCircle2 aria-label="Stage completed" className="text-green-600" />}
          <span className="ml-auto text-sm font-bold text-violet-700">{done} of {group.length} completed</span>
        </div>
        <div className="grid gap-5 md:grid-cols-2">{group.map(r => {
          const info = metadata(r);
          const row = history[r.id];
          const complete = row?.status==="completed";
          const status = complete ? "Completed" : row?.status==="in_progress" ? "In Progress" : "Not Started";
          return <article key={r.id} className="card flex flex-col p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-violet-700">
              <span>{info.video ? "YouTube Video" : "External Website / Guide"}</span>
              <span className="rounded-full bg-violet-50 px-3 py-1">{status}</span>
            </div>
            <h3 className="mt-4 text-xl font-black text-ink">{r.title}</h3>
            <p className="mt-2 text-sm font-semibold text-slate-600">{info.source} · {row?.duration_ms ? Math.ceil(row.duration_ms/60000)+" min" : info.duration}</p>
            <p className="my-3 leading-7 text-slate-600">{r.description}</p>
            {info.lesson && <p className="mb-2 text-sm text-ink">Featured lesson · {info.lesson}</p>}
            {info.video && <p className="mb-3 text-sm font-bold text-violet-700">{Math.floor(row?.watched_percentage ?? 0)}% watched {row?.validation_method==="video" && "· Viewing requirement met"}</p>}
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
              {info.video ? <>
                <button className="button-primary" onClick={() => {
                  setDialog({resource:r,mode:"video"});
                  if (!row || row.status==="not_started") void save(r,{});
                }}>{complete ? "Watch Again" : row?.status==="in_progress" ? "Continue Watching" : "Watch Video"}</button>
                {info.lesson && r.url && <a className="button-secondary" href={r.url} target="_blank" rel="noreferrer">Original collection <ExternalLink size={15}/></a>}
              </> : <>
                {r.url && <a className="button-primary" href={r.url} target="_blank" rel="noreferrer" onClick={() => void save(r,{})}>Open Learning Resource <ExternalLink size={15}/></a>}
                <button className="button-secondary" onClick={() => setDialog({resource:r,mode:"quiz"})}>Take Validation Quiz</button>
              </>}
            </div>
          </article>;
        })}</div>
      </section>;
    })}
    {dialog && <Modal labelledBy="lesson-heading" onClose={() => setDialog(undefined)}>
      <div className="text-ink">
        <div className="flex items-start justify-between gap-3">
          <h2 id="lesson-heading" className="text-xl font-black">{dialog.resource.title}</h2>
          <button className="button-secondary" onClick={() => setDialog(undefined)}>Close</button>
        </div>
        {error && <p role="alert" className="my-3 text-red-600">{error}</p>}
        {dialog.mode==="video" ?
          <Video id={metadata(dialog.resource).videoId} progress={history[dialog.resource.id]}
            save={change => save(dialog.resource,change)} fallback={() => setDialog({...dialog,mode:"fallback"})}/> :
          <>
            {dialog.mode==="fallback" && <p className="my-3">This video could not be embedded. Take the validation quiz instead. <a href={dialog.resource.url ?? undefined} target="_blank" rel="noreferrer" className="underline">Open on YouTube</a></p>}
            <Quiz save={change => save(dialog.resource,change)} />
          </>}
      </div>
    </Modal>}
  </>;
}
