const levels={
  federation:{title:'Espace Fédération',description:'Administration nationale de la plateforme.',route:'gestion'},
  ligue:{title:'Espace Ligue',description:'Gestion des activités et des clubs de la wilaya.',route:'gestion-ligue'},
  club:{title:'Espace Club',description:'Gestion de la fiche du club, de ses athlètes et de ses demandes.',route:'gestion-club'}
};
document.querySelectorAll('[data-level]').forEach(button=>button.onclick=()=>{
  const level=levels[button.dataset.level];
  document.querySelectorAll('[data-level]').forEach(b=>{
    b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));
  });
  document.querySelector('#level-title').textContent=level.title;
  document.querySelector('#level-description').textContent=level.description;
  document.querySelector('#demo-link').href='index.html#'+level.route;
});
