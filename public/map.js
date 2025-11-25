async function initMap(){
  const map = L.map('mapContainer', { zoomControl: true }).setView([20, 0], 2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
  }).addTo(map);

  const res = await fetch('/api/chefs');
  const chefs = await res.json();

  chefs.forEach(c => {
    if (typeof c.location?.lat === 'number'){
      const m = L.marker([c.location.lat, c.location.lng]).addTo(map);
      const popupText = `
        <div style="padding:8px">
          <strong>${c.name}</strong><br/>
          ${c.cuisine}<br/>
          ${c.location.city || ''}, ${c.location.country || ''}<br/>
          <small>${c.bio || ''}</small>
        </div>
      `;
      m.bindPopup(popupText);
    }
  });
}

initMap().catch(err => console.error('Map init error:', err));
