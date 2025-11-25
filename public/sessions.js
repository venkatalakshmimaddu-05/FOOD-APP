async function loadSessions(){
  // default: fetch all sessions by searching common cuisines and merging results
  const cuisines = ['chinese','mexican','italian','indian'];
  const container = document.getElementById('sessionsContainer');
  container.innerHTML = '';
  for (const c of cuisines){
    try{
      const res = await fetch('/api/search?q=' + encodeURIComponent(c));
      const json = await res.json();
      const sessions = (json.sessions || []).map(s => ({...s, cuisine: c}));
      if (sessions.length){
        const section = document.createElement('div');
        section.innerHTML = `<h3 style="margin-top:12px">${c.charAt(0).toUpperCase()+c.slice(1)} Sessions</h3>`;
        sessions.forEach(s => {
          const el = document.createElement('div');
          el.className = 'session-item';
          el.innerHTML = `<h4>${s.title}</h4><div style="color:var(--muted)">${s.description} • ${s.duration || ''}</div>`;
          section.appendChild(el);
        });
        container.appendChild(section);
      }
    } catch(err){ console.error(err); }
  }
}

loadSessions().catch(err => console.error(err));
