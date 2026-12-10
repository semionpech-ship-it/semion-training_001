const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const STORE='semion-training-v1';let exercises=[],day=DAYS[new Date().getDay()],tab='week';
let state={draft:{},history:[]};try{const saved=JSON.parse(localStorage.getItem(STORE));if(saved&&typeof saved==='object')state={draft:saved.draft||{},history:saved.history||[]}}catch{}
const $=s=>document.querySelector(s);const save=()=>localStorage.setItem(STORE,JSON.stringify(state));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';setTimeout(()=>$('#toast').style.display='none',2600)}
function render(){document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));for(const t of ['week','history','settings'])$('#'+t).hidden=t!==tab;
$('#heroTitle').textContent=tab==='week'?day+' training':tab==='history'?'Track your progress':'Your training, your data';$('#heroSub').textContent=tab==='week'?'Log each set and save when finished.':tab==='history'?'Every completed session in one place.':'Export backups to keep your records safe.';
$('#days').innerHTML=DAYS.map(d=>`<button class="${d===day?'active':''}" data-day="${d}">${d.slice(0,3)}</button>`).join('');$('#days').querySelectorAll('button').forEach(b=>b.onclick=()=>{day=b.dataset.day;render()});
let items=exercises.filter(e=>e.day===day);$('#dayTitle').textContent=day;$('#dayCount').textContent=items.length+' activities';
$('#exerciseList').innerHTML=items.map(e=>{let v=state.draft[e.id]||{};return `<article class="exercise" data-id="${e.id}"><div class="exhead"><div><span class="pill">${esc(e.focus)}</span><h3>${esc(e.name)}</h3></div><label class="check"><input type="checkbox" data-field="done" ${v.done?'checked':''}>Done</label></div>${e.notes?`<p class="notes">${esc(e.notes)}</p>`:''}<div class="fields"><label>Sets<input data-field="sets" placeholder="—" value="${esc(v.sets??e.sets)}"></label><label>Reps / time<input data-field="reps" placeholder="—" value="${esc(v.reps??e.reps)}"></label><label>Load (kg)<input data-field="load" placeholder="—" value="${esc(v.load??e.load)}"></label></div></article>`}).join('');
$('#exerciseList').querySelectorAll('input').forEach(input=>input.addEventListener('change',()=>{const id=input.closest('article').dataset.id;const field=input.dataset.field;state.draft[id]??={};state.draft[id][field]=field==='done'?input.checked:input.value;save()}));
$('#historyList').innerHTML=state.history.length?state.history.slice().reverse().map(h=>`<div class="historyitem"><strong>${esc(h.day)} · ${new Date(h.date).toLocaleDateString('en-GB')}</strong><p>${h.completed} completed of ${h.entries.length} activities</p><details><summary>View details</summary>${h.entries.map(e=>`<p>${e.done?'✓':'○'} ${esc(e.name)} — ${esc(e.sets)} sets · ${esc(e.reps)} reps · ${esc(e.load)} kg</p>`).join('')}</details></div>`).join(''):'<div class="panel"><p>No sessions saved yet. Your first workout will appear here.</p></div>';
}
$('#saveSession').onclick=()=>{const items=exercises.filter(e=>e.day===day);const entries=items.map(e=>({...e,...state.draft[e.id]}));if(!confirm('Save this '+day+' workout to history?'))return;state.history.push({date:new Date().toISOString(),day,completed:entries.filter(e=>e.done).length,entries});items.forEach(e=>delete state.draft[e.id]);save();render();toast('Workout saved')};
$('#resetDay').onclick=()=>{if(!confirm('Clear unsaved entries for '+day+'?'))return;exercises.filter(e=>e.day===day).forEach(e=>delete state.draft[e.id]);save();render()};
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});
$('#export').onclick=()=>{const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),...state},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='semion-training-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('#import').onchange=async ev=>{const file=ev.target.files[0];if(!file)return;try{const obj=JSON.parse(await file.text());if(!Array.isArray(obj.history)||!obj.draft||typeof obj.draft!=='object')throw Error('Invalid backup');if(!confirm('Replace current workout history and entries with this backup?'))return;state={history:obj.history,draft:obj.draft};save();render();toast('Backup imported')}catch{toast('Invalid backup file')}ev.target.value=''};
let remaining=90,running=false,interval=null,endAt=0;function clock(){const m=Math.floor(remaining/60),s=remaining%60;$('#clock').textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')}function stop(){running=false;clearInterval(interval);$('#timerToggle').textContent='Start'}function tick(){remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));clock();if(!remaining){stop();if(navigator.vibrate)navigator.vibrate([200,100,200]);toast('Rest complete')}}$('#timerToggle').onclick=()=>{if(running){tick();stop()}else{if(!remaining)remaining=90;running=true;endAt=Date.now()+remaining*1000;interval=setInterval(tick,250);$('#timerToggle').textContent='Pause'}};$('#minus').onclick=()=>{remaining=Math.max(0,remaining-15);if(running)endAt=Date.now()+remaining*1000;clock()};$('#plus').onclick=()=>{remaining+=15;if(running)endAt=Date.now()+remaining*1000;clock()};clock();
exercises=[{"id":1,"day":"Sunday","focus":"Legs","name":"Barbell Split Squat","sets":"","reps":"12 / leg","load":"60","notes":"Stationary stance; complete one leg before switching"},{"id":2,"day":"Sunday","focus":"Traps","name":"Trap Bar Shrugs","sets":"","reps":"15","load":"120","notes":"Hex bar"},{"id":3,"day":"Sunday","focus":"Calves","name":"Seated Calf Raises","sets":"","reps":"","load":"","notes":"Weight placed on thighs near knees"},{"id":4,"day":"Sunday","focus":"Back","name":"Weighted Neutral-Grip Pull-Ups","sets":"","reps":"15 total","load":"+15","notes":"Rest-pause as needed; palms facing"},{"id":5,"day":"Sunday","focus":"Triceps","name":"Weighted Triceps-Focused Dips","sets":"","reps":"15","load":"+15","notes":"Upright torso; elbows close"},{"id":6,"day":"Sunday","focus":"Core","name":"Medicine Ball V-Up Passes","sets":"","reps":"15","load":"","notes":"Pass ball feet to hands and back"},{"id":7,"day":"Sunday","focus":"Chest","name":"Machine Chest Fly (Pec Deck)","sets":"","reps":"","load":"","notes":""},{"id":8,"day":"Sunday","focus":"Biceps","name":"Incline Dumbbell Biceps Curls","sets":"","reps":"15","load":"8 each","notes":"Reclined bench"},{"id":9,"day":"Sunday","focus":"Shoulders","name":"Dumbbell Lateral Raises","sets":"","reps":"15","load":"8 each","notes":"Followed by reverse flyes"},{"id":10,"day":"Sunday","focus":"Shoulders","name":"Bent-Over Dumbbell Reverse Flyes","sets":"","reps":"15","load":"8 each","notes":"Immediately after lateral raises"},{"id":11,"day":"Sunday","focus":"Recovery","name":"Cool-Down and Light Stretching","sets":"","reps":"","load":"","notes":""},{"id":12,"day":"Monday","focus":"Neck","name":"Resistance Band Neck Extension","sets":"","reps":"","load":"","notes":"Band anchored to wall bars"},{"id":13,"day":"Monday","focus":"Core","name":"Standing Resistance Band Woodchoppers","sets":"","reps":"","load":"","notes":"Torso rotation; exact direction unspecified"},{"id":14,"day":"Monday","focus":"Neck","name":"Resistance Band Neck Rotation","sets":"","reps":"15 / side","load":"","notes":"Head rotation, not lateral flexion"},{"id":15,"day":"Monday","focus":"Core","name":"Standing Resistance Band Side Bends","sets":"","reps":"15 / side","load":"","notes":"Thicker band; low anchor"},{"id":16,"day":"Monday","focus":"Neck","name":"Supine Weighted Neck Flexion","sets":"2","reps":"15","load":"24","notes":"Warm-ups: 8 kg x 15; 16 kg x 15; kettlebell on forehead"},{"id":17,"day":"Monday","focus":"Core","name":"Weighted Russian Twists","sets":"","reps":"20 total","load":"16","notes":"10 per side"},{"id":18,"day":"Monday","focus":"Core","name":"Plank with Contralateral Arm and Leg Raises","sets":"2","reps":"","load":"","notes":"Opposite arm and leg simultaneously"},{"id":19,"day":"Monday","focus":"Core","name":"Standing Resistance Band Pallof Press","sets":"","reps":"","load":"","notes":"Anti-rotation; trunk stays square"},{"id":20,"day":"Monday","focus":"Cardio","name":"Backward Incline Treadmill Walking","sets":"","reps":"15 min","load":"","notes":"Low speed; high incline"},{"id":21,"day":"Tuesday","focus":"Legs","name":"Barbell Back Squat","sets":"2","reps":"15","load":"85","notes":"Working sets"},{"id":22,"day":"Tuesday","focus":"Biceps","name":"EZ-Bar Biceps Curls","sets":"","reps":"15","load":"","notes":""},{"id":23,"day":"Tuesday","focus":"Core","name":"Kneeling EZ-Bar Rollouts","sets":"","reps":"15","load":"","notes":"Small plates on bar; from knees"},{"id":24,"day":"Tuesday","focus":"Traps","name":"Barbell Shrugs","sets":"","reps":"15","load":"120","notes":"Straight barbell"},{"id":25,"day":"Tuesday","focus":"Back","name":"Bent-Over Barbell Rows","sets":"","reps":"","load":"","notes":"Knees slightly bent; row toward lower abdomen"},{"id":26,"day":"Tuesday","focus":"Chest","name":"Weighted Knuckle Push-Ups","sets":"","reps":"15","load":"+25","notes":"Plate on back; on fists"},{"id":27,"day":"Tuesday","focus":"Shoulders","name":"Seated Barbell Shoulder Press","sets":"","reps":"","load":"","notes":"Bench approximately 75 degrees"},{"id":28,"day":"Tuesday","focus":"Core","name":"Kneeling Cable Crunches (Prayer Crunches)","sets":"","reps":"","load":"","notes":"High cable"},{"id":29,"day":"Tuesday","focus":"Triceps","name":"Cable Triceps Pushdowns","sets":"","reps":"","load":"","notes":"Facing cable; elbows beside torso"},{"id":30,"day":"Thursday","focus":"Neck","name":"Resistance Band Neck Extension","sets":"","reps":"","load":"","notes":"Same as Monday"},{"id":31,"day":"Thursday","focus":"Neck","name":"Resistance Band Neck Rotation","sets":"","reps":"","load":"","notes":"Same as Monday"},{"id":32,"day":"Thursday","focus":"Neck","name":"Supine Weighted Neck Flexion","sets":"","reps":"","load":"","notes":"Same exercise as Monday; parameters to confirm"},{"id":33,"day":"Thursday","focus":"Core","name":"Plank Kettlebell Drag (Plank Pull-Through)","sets":"2","reps":"","load":"","notes":"Drag kettlebell side to side"},{"id":34,"day":"Thursday","focus":"Core","name":"Single-Arm Kettlebell Suitcase Carry","sets":"2–3","reps":"","load":"32","notes":"Per-hand distance/reps not confirmed"},{"id":35,"day":"Thursday","focus":"Core","name":"Dumbbell Dead Bug","sets":"2","reps":"","load":"","notes":""},{"id":36,"day":"Thursday","focus":"Glutes","name":"Single-Leg Glute Bridge","sets":"2","reps":"","load":"","notes":""},{"id":37,"day":"Wednesday","focus":"Cardio","name":"Cardio / Conditioning","sets":"","reps":"","load":"","notes":"Session details to be defined"},{"id":38,"day":"Friday","focus":"Glutes","name":"Barbell Hip Thrust","sets":"","reps":"","load":"","notes":"Heavy"},{"id":39,"day":"Friday","focus":"Hamstrings","name":"Leg Curl","sets":"","reps":"","load":"","notes":"Seated vs lying to confirm"},{"id":40,"day":"Friday","focus":"Adductors","name":"Hip Adduction Machine","sets":"","reps":"","load":"","notes":"Bring legs together"},{"id":41,"day":"Friday","focus":"Abductors","name":"Hip Abduction Machine","sets":"","reps":"","load":"","notes":"Move legs apart"},{"id":42,"day":"Friday","focus":"Calves","name":"Single-Leg Standing Calf Raise with Dumbbell","sets":"","reps":"","load":"","notes":"One leg at a time; standing on step"},{"id":43,"day":"Friday","focus":"Shins","name":"Wall Tibialis Raises","sets":"","reps":"20","load":"","notes":"Heels on floor, feet ~15–30 cm from wall"},{"id":44,"day":"Friday","focus":"Chest","name":"Seated Cable Chest Fly","sets":"","reps":"","load":"","notes":"Bench between dual adjustable pulleys"},{"id":45,"day":"Friday","focus":"Shoulders","name":"Single-Arm Cable Lateral Raise","sets":"","reps":"","load":"","notes":"Alternate arms; middle deltoid"},{"id":46,"day":"Friday","focus":"Shoulders","name":"Single-Arm Cable Rear Delt Fly","sets":"","reps":"","load":"","notes":"Alternate arms; rear deltoid"},{"id":47,"day":"Friday","focus":"Chest","name":"Incline Barbell Bench Press","sets":"","reps":"15","load":"","notes":"Bench approximately 30 degrees; NOT shoulder press"},{"id":48,"day":"Friday","focus":"Biceps","name":"Biceps Exercise — To Be Confirmed","sets":"","reps":"","load":"","notes":"Exercise not yet recalled"},{"id":49,"day":"Saturday","focus":"Recovery","name":"Rest Day / Optional Light Walking","sets":"","reps":"","load":"","notes":"Very easy walking only"}];render();


const appVersion = document.getElementById('appVersion');
const swStatus = document.getElementById('swStatus');
const updateStatus = document.getElementById('updateStatus');

if (appVersion) appVersion.textContent = '1.1-update-test';

const setUpdateStatus = message => {
  if (updateStatus) updateStatus.textContent = message;
};

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js', {
        updateViaCache: 'none'
      });

      const showWorkerStatus = () => {
        if (swStatus) {
          swStatus.textContent = registration.active
            ? 'Active'
            : registration.installing
              ? 'Installing'
              : registration.waiting
                ? 'Waiting'
                : 'Not active';
        }
      };

      showWorkerStatus();

      const checkForUpdates = async () => {
        if (!navigator.onLine) {
          setUpdateStatus('Offline');
          return;
        }

        setUpdateStatus('Checking for updates...');

        try {
          await registration.update();
          showWorkerStatus();
          setUpdateStatus('Update check completed. Reload to check the latest page.');
        } catch (error) {
          setUpdateStatus('Update check failed: ' + error.message);
        }
      };

      checkForUpdates();

      window.addEventListener('pageshow', checkForUpdates);
      window.addEventListener('focus', checkForUpdates);
      window.addEventListener('online', checkForUpdates);

      document.getElementById('checkUpdates')
        ?.addEventListener('click', checkForUpdates);

      document.getElementById('reloadApp')
        ?.addEventListener('click', () => window.location.reload());

      registration.addEventListener('updatefound', showWorkerStatus);
      navigator.serviceWorker.addEventListener('controllerchange', showWorkerStatus);
    } catch (error) {
      if (swStatus) swStatus.textContent = 'Registration failed';
      setUpdateStatus(error.message);
    }
  });
} else {
  if (swStatus) swStatus.textContent = 'Not supported';
}

