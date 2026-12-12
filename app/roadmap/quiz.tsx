import { useEffect, useRef, useState } from "react";
import type { Save } from "./learning";

export function Quiz({save}: {save: Save}) {
  const [questions,setQuestions] = useState<string[][]>([]);
  const [answers,setAnswers] = useState([-1,-1,-1]);
  const [score,setScore] = useState<number | null>(null);
  const [busy,setBusy] = useState(true);
  const start = useRef(save);
  useEffect(() => {
    void start.current({p_quiz:true}).then(result => {
      if (result) setQuestions(result.questions);
      setBusy(false);
    });
  },[]);
  if (!questions.length) return <p>{busy ? "Loading quiz…" : "Close and reopen to retry."}</p>;
  if (score !== null) return <div className="mt-5" role="status">
    <p className="font-bold">{score} of 3 correct · {score>=2 ? "Completed" : "You need 2 correct answers to pass."}</p>
    {score<2 && <button className="button-primary mt-4" onClick={() => {
      setScore(null); setAnswers([-1,-1,-1]);
    }}>Retry Quiz</button>}
  </div>;
  return <form onSubmit={async event => {
    event.preventDefault();
    setBusy(true);
    const result = await save({p_quiz:true,p_answers:answers});
    setScore(result?.score ?? null);
    setBusy(false);
  }}>
    <p className="mt-3 text-slate-600">Answer at least 2 of 3 questions correctly to complete this resource.</p>
    {questions.map(([prompt,...options],i) => <fieldset key={prompt} disabled={busy} className="mt-5">
      <legend className="font-bold">{i+1}. {prompt}</legend>
      {options.map((option,j) => <label key={option} className="mt-2 flex cursor-pointer items-center gap-3">
        <input type="radio" required name={"question"+i} checked={answers[i]===j} className="accent-violet-700"
          onChange={() => setAnswers(answers.map((answer,k) => k===i ? j : answer))} />
        {option}
      </label>)}
    </fieldset>)}
    <button disabled={busy || answers.includes(-1)} className="button-primary mt-6 disabled:opacity-50">Submit Answers</button>
  </form>;
}
