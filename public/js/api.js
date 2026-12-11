window.api = async function (path, options = {}) {
  const auth = window.auth;
  const user = auth && auth.currentUser;
  if (!user) throw new Error("Inicia sesión para continuar.");
  const base = (window.CIUDAD_CONFIG && window.CIUDAD_CONFIG.apiBaseUrl || "").replace(/\/$/, "");
  if (!base) throw new Error("Configura apiBaseUrl con la dirección HTTPS de tu proyecto Vercel en firebase-config.js.");
  const token = await user.getIdToken();
  const response = await fetch(base + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo completar la operación.");
  return data;
};
