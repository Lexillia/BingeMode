try {
  if (sessionStorage.getItem('bb_landing_seen') === '1') document.documentElement.classList.add('skip-landing');
} 
catch (e) {}