let clics = 0;
document.getElementById('btn').addEventListener('click', () => {
  clics++;
  document.getElementById('mensaje').textContent = `Has hecho clic ${clics} ${clics === 1 ? 'vez' : 'veces'}.`;
});
