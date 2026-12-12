-- Apply after the assessment pathway migration. Resource IDs already scope progress to a career.
alter table public.roadmap_progress
  add column if not exists watched_percentage numeric not null default 0 check (watched_percentage between 0 and 100),
  add column if not exists watched_intervals jsonb not null default '[]',
  add column if not exists duration_ms bigint,
  add column if not exists validation_method text;

-- Retain owner reads and deletes (including pathway reset). Writes go through the RPC.
revoke insert, update on public.roadmap_progress from public, anon, authenticated;

create table if not exists public.roadmap_quizzes (
  priority integer primary key, pattern text not null, questions jsonb not null, answers integer[] not null
);
alter table public.roadmap_quizzes enable row level security;
revoke all on public.roadmap_quizzes from public, anon, authenticated;
insert into public.roadmap_quizzes values
(1, 'react', '[["Which hook stores local state?","useEffect","useState","useRef only"],["How does a parent pass data down?","CSS selectors","Keys only","Props"],["What helps React match list items across renders?","Array length","Stable keys","Class names"]]', array[1,2,1]),
(2, 'javascript30', '[["Which method listens for clicks?","querySelector","addEventListener","createElement"],["Which array method transforms each item?","find","includes","map"],["What does querySelector return for no match?","null","An empty array","false"]]', array[1,2,0]),
(3, 'portfolio|frontend mentor|responsive|flexbox|html|odin', '[["Which rule adapts a layout to screen width?","Font declaration","Keyframe","Media query"],["Which element identifies primary navigation?","nav","aside","footer"],["What does flex-wrap allow?","Automatic image compression","Items on multiple lines","Changing DOM order"]]', array[2,0,1]),
(4, 'node|freecodecamp: backend', '[["What runs JavaScript outside a browser?","CSS Grid","HTML","Node.js"],["Which file declares npm dependencies?","index.html","package.json","README.md"],["Which operation keeps the event loop responsive?","Asynchronous file read","Busy waiting","Synchronous file read"]]', array[2,1,0]),
(5, 'api|backend|realworld|full stack|cs50w', '[["Which HTTP method normally retrieves a record?","DELETE","PATCH","GET"],["Which response signals successful creation?","404","201","500"],["Where must incoming request data be validated?","Only in the browser","On the server","Only in documentation"]]', array[2,1,1]),
(6, 'sql|stratascratch|datalemur', '[["Which clause filters rows before grouping?","WHERE","HAVING","ORDER BY"],["Which join keeps every left row?","INNER JOIN","CROSS JOIN with an empty table","LEFT JOIN"],["Which expression counts all rows including nulls?","COUNT(*)","COUNT(nullable_column)","SUM(id)"]]', array[0,2,0]),
(7, 'eda on|analyst|data science', '[["What should you inspect before filling missing values?","Chart colours","Patterns of missingness","File name length"],["Which statistic resists extreme outliers?","Mean","Median","Range"],["Which chart shows the distribution of a numeric variable?","Pie chart","Flow chart","Histogram"]]', array[1,1,2]),
(8, 'figma|daily ui|ui/ux crash', '[["What keeps repeated controls consistent?","Detached copies","Random spacing","Reusable components"],["Which feature adapts spacing as content changes?","Flattening","Auto layout","Raster export"],["What helps distinguish a primary action?","Identical emphasis everywhere","Removing labels","Visual hierarchy"]]', array[2,1,2]),
(9, 'ux|redesign|design challenges', '[["What does a wireframe establish?","Production code","Content structure","Final brand colours"],["How can you test a checkout flow?","Count screens","Compare file sizes","Observe users completing a purchase task"],["Which prompt avoids leading a participant?","What would you do next?","Is this button easy to find?","Do you like our improved design?"]]', array[1,2,0]),
(10, 'docker', '[["What defines image build instructions?","Container ID","Dockerfile","Volume name"],["What is a running instance of an image?","Container","Registry","Layer"],["What preserves data across container replacements?","Temporary writable layer","Container logs alone","Named volume"]]', array[1,0,2]),
(11, 'aws|cloud', '[["Which resource supplies virtual compute on AWS?","EC2","S3","Route 53"],["Which service stores objects?","S3","IAM","EC2"],["What helps handle varying demand?","Auto scaling","A fixed hostname","Longer log retention"]]', array[0,0,0]),
(12, 'devops', '[["What should run automatically on a code change?","Production data deletion","Manual release approval only","Integration tests"],["Which metric helps detect slow requests?","Repository size","Commit length","Response latency"],["What restores a previously working release?","Log rotation","Reformatting code","Rollback"]]', array[2,2,2]),
(13, 'pytorch|neural|deep learning|hugging', '[["What does backpropagation compute?","Gradients","Dataset size","Class names"],["Which component updates model weights?","Data loader","Tokenizer","Optimizer"],["What does a loss function measure?","Training file size","Prediction error","Number of layers"]]', array[0,2,1]),
(14, 'machine learning|housing|drivendata', '[["What kind of task predicts a continuous price?","Classification","Regression","Clustering"],["Which data should guide hyperparameter tuning?","Final test set","Unlabelled predictions only","Validation set"],["What suggests overfitting?","Equal low errors","High errors on both sets","Low training error and high validation error"]]', array[1,2,2]),
(15, '.*', '[["What makes a project goal testable?","A longer title","A tool list","Observable acceptance criteria"],["How can you check a new skill?","Bookmark the lesson","Apply it to a fresh example","Count the headings"],["What makes project feedback actionable?","A star rating alone","A view count","A specific issue and reproduction steps"]]', array[2,1,2])
on conflict (priority) do update set pattern=excluded.pattern, questions=excluded.questions, answers=excluded.answers;

create or replace function public.record_learning(
  p_resource uuid, p_intervals jsonb default '[]', p_duration bigint default null,
  p_ended boolean default false, p_quiz boolean default false, p_answers integer[] default null
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  student uuid := auth.uid();
  lesson roadmap_resources;
  progress roadmap_progress;
  quiz roadmap_quizzes;
  score integer;
  method text;
begin
  select r.* into strict lesson from roadmap_resources r
    join assessment_results a on coalesce(a.active_career,a.recommended_career)=r.career_track
    where a.user_id=student and r.id=p_resource for update of a;

  insert into roadmap_progress(user_id,resource_id,status,started_at)
    values(student,p_resource,'in_progress',now()) on conflict do nothing;
  select * into strict progress from roadmap_progress
    where user_id=student and resource_id=p_resource for update;

  if p_quiz then
    select * into strict quiz from roadmap_quizzes where lesson.title ~* pattern order by priority limit 1;
    if cardinality(p_answers)=3 then
      select count(*) into score from generate_series(1,3) i where p_answers[i]=quiz.answers[i];
      if score>=2 then method := 'quiz'; end if;
    end if;
  elsif p_duration > 0 and lesson.url ~* '(youtube(-nocookie)?\.com/|youtu\.be/)' then
    -- Merge overlapping and adjacent millisecond ranges, including concurrent tabs.
    progress.duration_ms := coalesce(progress.duration_ms,p_duration);
    with spans as (
      select int8range(greatest(0,(v->>0)::bigint),least(progress.duration_ms,(v->>1)::bigint),'[)') as span
      from jsonb_array_elements(progress.watched_intervals || p_intervals) v
      where v->>0 is not null and v->>1 is not null
    ), merged as (select unnest(range_agg(span)) as part from spans)
    select coalesce(jsonb_agg(jsonb_build_array(lower(part),upper(part)) order by lower(part)),'[]'),
      trunc(coalesce(sum(upper(part)-lower(part)),0)*100/progress.duration_ms,2)
      into progress.watched_intervals,progress.watched_percentage from merged;
    if p_ended and progress.watched_percentage>=90 then method := 'video'; end if;
  end if;

  update roadmap_progress set
    status=case when progress.status='completed' or method is not null then 'completed' else 'in_progress' end,
    started_at=coalesce(progress.started_at,now()),
    completed_at=coalesce(progress.completed_at,case when method is not null then now() end),
    validation_method=coalesce(progress.validation_method,method),
    watched_percentage=progress.watched_percentage, watched_intervals=progress.watched_intervals,
    duration_ms=progress.duration_ms
    where id=progress.id returning * into progress;
  return jsonb_build_object('progress',to_jsonb(progress),'questions',quiz.questions,'score',score);
end;
$$;
revoke all on function public.record_learning(uuid,jsonb,bigint,boolean,boolean,integer[]) from public, anon;
grant execute on function public.record_learning(uuid,jsonb,bigint,boolean,boolean,integer[]) to authenticated;
