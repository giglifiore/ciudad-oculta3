(function () {
  if (!window.CIUDAD_CONFIG || !window.CIUDAD_CONFIG.firebase) {
    console.error("Falta public/firebase-config.js. Copia firebase-config.example.js y completa la configuración.");
    return;
  }
  if (!firebase.apps.length) firebase.initializeApp(window.CIUDAD_CONFIG.firebase);
  window.auth = firebase.auth();
})();
