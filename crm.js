'use strict';
const API = 'https://api.sandipsonawane.com';
const $ = (s) => document.querySelector(s);
const esc = (v='') => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const moneyDate = (v) => v ? new Date(`${v}T00:00:00`).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '—';
let user = null, tab = 'overview', leads = [], agents = [];
const statuses = ['new','contacted','follow_up','application','converted','closed'];
const statusLabels = {new:'New',contacted:'Contacted',follow_up:'Follow-up',application:'Application',converted:'Converted',closed:'Closed'};
function message(el, text, good=false){ if(!el)return; el.textContent=text||''; el.style.color=good?'#13795b':'#a33'; }
function showApp(on){ $('#login-view').classList.toggle('hidden',on); $('#app-view').classList.toggle('hidden',!on); $('#logout').classList.toggle('hidden',!on); }
async function api(path, options={}){
  const response = await fetch(`${API}${path}`, {method:options.method||'GET', credentials:'include', headers:{'Content-Type':'application/json',...(options.headers||{})}, body:options.body===undefined?undefined:JSON.stringify(options.body)});
  let data={}; try{data=await response.json()}catch{}
  if(!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
function canAdmin(){return user?.role==='admin';}
function setTab(next){ if(next==='team'&&!canAdmin()) next='leads'; tab=next; $('#tabs').querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab)); render(); }
function renderStats(){
  const today=new Date().toISOString().slice(0,10);
  $('#stat-total').textContent=leads.length;
  $('#stat-new').textContent=leads.filter(x=>x.status==='new').length;
  $('#stat-followups').textContent=leads.filter(x=>x.next_follow_up && x.next_follow_up<=today && !['converted','closed'].includes(x.status)).length;
  $('#team-stat-card').classList.toggle('hidden',!canAdmin());
  $('#stat-team').textContent=agents.filter(x=>x.active===1).length;
  $('#today').textContent=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
}
function render(){
  renderStats();
  $('#team-tab').classList.toggle('hidden',!canAdmin());
  const titles={overview:'Overview',leads:'Enquiries / Leads',team:'Employees'};
  $('#section-title').textContent=titles[tab];
  $('#section-kicker').textContent=tab==='overview'?'BUSINESS SUMMARY':tab==='team'?'ADMINISTRATION':'MANAGE WEBSITE ENQUIRIES';
  if(tab==='overview') renderOverview(); else if(tab==='leads') renderLeads(); else renderTeam();
}
function renderOverview(){
  const due=leads.filter(x=>x.next_follow_up && x.next_follow_up<=new Date().toISOString().slice(0,10) && !['converted','closed'].includes(x.status)).slice(0,6);
  const latest=leads.slice(0,6);
  $('#panel').innerHTML=`<div class="crm-grid"><article class="crm-card"><h3>Lead pipeline</h3>${statuses.map(s=>`<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #edf1f5"><span>${statusLabels[s]}</span><b>${leads.filter(x=>x.status===s).length}</b></div>`).join('')}</article><article class="crm-card"><h3>Follow-ups due</h3>${due.length?due.map(x=>`<div style="padding:8px 0;border-bottom:1px solid #edf1f5"><b>${esc(x.name)}</b><div class="crm-muted">${esc(x.phone)} · ${moneyDate(x.next_follow_up)}</div></div>`).join(''):'<p class="crm-muted">No overdue or due follow-ups.</p>'}</article><article class="crm-card"><h3>Recent enquiries</h3>${latest.length?latest.map(x=>`<div style="padding:8px 0;border-bottom:1px solid #edf1f5"><b>${esc(x.name)}</b><div class="crm-muted">${esc(x.interest)} · ${moneyDate(String(x.created_at||'').slice(0,10))}</div></div>`).join(''):'<p class="crm-muted">No enquiries received yet.</p>'}</article></div>`;
}
function renderLeads(){
  if(!leads.length){$('#panel').innerHTML='<div class="crm-empty">No enquiries found yet. New website enquiries will appear here after customers submit the callback form.</div>';return;}
  $('#panel').innerHTML=`<div class="crm-table-wrap"><table><thead><tr><th>Customer</th><th>Interest</th><th>Source / language</th><th>Assigned employee</th><th>Status</th><th>Next follow-up</th><th>Update</th></tr></thead><tbody>${leads.map(l=>{
    const agentOptions=agents.map(a=>`<option value="${esc(a.id)}" ${l.assigned_to===a.id?'selected':''}>${esc(a.full_name)}</option>`).join('');
    const assignCell=canAdmin()?`<select data-assign="${esc(l.id)}"><option value="">Unassigned</option>${agentOptions}</select>`:esc(l.agent_name||'You');
    return `<tr><td><b>${esc(l.name)}</b><br><span class="crm-muted">${esc(l.phone)}</span><br><span class="crm-muted">${esc(l.message||'')}</span></td><td>${esc(l.interest)}<br><span class="crm-muted">${esc(l.frequency||'')} ${esc(l.premium||'')}</span></td><td>${esc(l.source||'Website')}<br>${esc(l.language||'English')}</td><td>${assignCell}</td><td><select data-status="${esc(l.id)}">${statuses.map(s=>`<option value="${s}" ${l.status===s?'selected':''}>${statusLabels[s]}</option>`).join('')}</select></td><td><input type="date" data-follow="${esc(l.id)}" value="${esc(l.next_follow_up||'')}"></td><td><button class="crm-action primary" type="button" data-save="${esc(l.id)}">Save</button></td></tr>`;
  }).join('')}</tbody></table></div><p class="crm-note">Only administrators can assign or reassign leads. Employees can view and update leads assigned to their own account.</p>`;
  $('#panel').querySelectorAll('[data-save]').forEach(btn=>btn.addEventListener('click',()=>saveLead(btn.dataset.save)));
}
async function saveLead(id){
  const status=$(`[data-status="${CSS.escape(id)}"]`)?.value;
  const nextFollowUp=$(`[data-follow="${CSS.escape(id)}"]`)?.value||null;
  const body={leadId:id,status,nextFollowUp};
  if(canAdmin()){body.assignedTo=$(`[data-assign="${CSS.escape(id)}"]`)?.value||null;}
  try{await api('/api/crm/leads',{method:'PATCH',body});message($('#app-message'),'Lead updated successfully.',true);await loadData();}catch(e){message($('#app-message'),e.message);}
}
function renderTeam(){
  if(!canAdmin())return;
  $('#panel').innerHTML=`<div class="crm-section-head"><p class="crm-muted">Create and manage employee access to assigned leads.</p><button type="button" id="add-employee" class="crm-action primary">＋ Add employee</button></div>${agents.length?`<div class="crm-table-wrap"><table><thead><tr><th>Employee</th><th>Email</th><th>Status</th><th>Action</th></tr></thead><tbody>${agents.map(a=>`<tr><td>${esc(a.full_name)}</td><td>${esc(a.email)}</td><td><span class="crm-badge">${a.active===1?'Active':'Inactive'}</span></td><td><button class="crm-action" data-toggle-user="${esc(a.id)}" data-active="${a.active===1?'false':'true'}">${a.active===1?'Deactivate':'Activate'}</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="crm-empty">No employees created yet.</div>'}`;
  $('#add-employee').addEventListener('click',openEmployeeModal);
  $('#panel').querySelectorAll('[data-toggle-user]').forEach(b=>b.addEventListener('click',()=>toggleEmployee(b.dataset.toggleUser,b.dataset.active==='true')));
}
async function loadData(){
  message($('#app-message'),'Loading CRM data…',true);
  const [leadData,teamData]=await Promise.all([api('/api/crm/leads'),canAdmin()?api('/api/crm/users'):Promise.resolve({users:[]})]);
  leads=leadData.leads||[]; agents=teamData.users||[];
  leads.forEach(l=>{if(!l.status)l.status='new'});
  render(); message($('#app-message'),`Loaded ${leads.length} lead(s).`,true);
}
async function checkSession(){
  try{const data=await api('/api/auth/me');user=data.user;await enterApp();}
  catch{user=null;showApp(false);}
}
async function enterApp(){
  showApp(true);$('#welcome-name').textContent=(user?.name||'Team member')+'.';
  $('#team-tab').classList.toggle('hidden',!canAdmin());
  if(!canAdmin()&&tab==='team')tab='leads';
  try{await loadData();}catch(e){message($('#app-message'),e.message);}
}
$('#login-form').addEventListener('submit',async e=>{
  e.preventDefault();const btn=$('#login-submit');btn.disabled=true;btn.textContent='Signing in…';message($('#login-message'),'');
  try{const data=await api('/api/auth/login',{method:'POST',body:{email:$('#email').value.trim(),password:$('#password').value}});user=data.user;$('#password').value='';tab='overview';await enterApp();}
  catch(err){message($('#login-message'),err.message);}
  finally{btn.disabled=false;btn.textContent='Sign in securely';}
});
$('#logout').addEventListener('click',async()=>{try{await api('/api/auth/logout',{method:'POST',body:{}})}catch{}user=null;leads=[];agents=[];showApp(false);message($('#login-message'),'You have signed out.',true)});
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b&&!b.classList.contains('hidden'))setTab(b.dataset.tab)});
$('#refresh-btn').addEventListener('click',()=>loadData().catch(e=>message($('#app-message'),e.message)));
function openEmployeeModal(){message($('#employee-message'),'');$('#employee-form').reset();$('#employee-modal').classList.remove('hidden');}
function closeEmployeeModal(){$('#employee-modal').classList.add('hidden');}
$('#employee-modal-close').addEventListener('click',closeEmployeeModal);
$('#employee-modal').addEventListener('click',e=>{if(e.target===$('#employee-modal'))closeEmployeeModal()});
$('#employee-form').addEventListener('submit',async e=>{
  e.preventDefault();const btn=$('#employee-submit');btn.disabled=true;btn.textContent='Creating…';
  try{await api('/api/crm/users',{method:'POST',body:{name:$('#employee-name').value.trim(),email:$('#employee-email').value.trim(),password:$('#employee-password').value}});message($('#employee-message'),'Employee account created.',true);$('#employee-form').reset();await loadData();setTab('team');closeEmployeeModal();}
  catch(err){message($('#employee-message'),err.message);}
  finally{btn.disabled=false;btn.textContent='Create employee account';}
});
async function toggleEmployee(userId,active){
  const verb=active?'activate':'deactivate';if(!confirm(`Are you sure you want to ${verb} this employee?`))return;
  try{await api('/api/crm/users',{method:'PATCH',body:{userId,active}});await loadData();}catch(e){message($('#app-message'),e.message);}
}
checkSession();
