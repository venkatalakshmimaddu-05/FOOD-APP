async function loadChefs(){
  const res = await fetch('/api/chefs');
  const chefs = await res.json();
  const out = document.getElementById('chefsContainer');
  out.innerHTML = '';
  chefs.forEach(c => {
    const el = document.createElement('div');
    el.className = 'chef-card';
    el.innerHTML = `
      <img src="${c.avatar}" alt="${c.name}" />
      <div class="chef-meta">
        <h4>${c.name}</h4>
        <div style="color:var(--muted)">${c.cuisine} • ${c.location.city || ''}, ${c.location.country || ''}</div>
        <p style="margin-top:6px">${c.bio || ''}</p>
      </div>
    `;
    out.appendChild(el);
  });
}

loadChefs().catch(err => console.error(err));
