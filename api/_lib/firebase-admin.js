import admin from "firebase-admin";

let app;
export function getAdmin() {
  if (app) return admin;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("Falta FIREBASE_SERVICE_ACCOUNT_JSON en las variables de entorno de Vercel.");
  const serviceAccount = JSON.parse(raw);
  app = admin.apps.length ? admin.app() : admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
  return admin;
}
