// =====================================================================
// CONFIGURACIÓN DE LA NUBE (Firebase)
//
// 1. Sigue la guía SETUP-NUBE.md para crear tu proyecto gratis.
// 2. Pega aquí el objeto firebaseConfig que te da Firebase.
//    (Estos datos NO son secretos: Firebase los diseñó para ir en la página.
//     La seguridad la ponen las reglas de firestore.rules.)
// 3. Sube el archivo a GitHub. Listo: la app pedirá iniciar sesión.
//
// Mientras esté en null, la app funciona guardando solo en el teléfono.
// También puedes pegar la configuración desde Ajustes > Nube sin tocar código.
// =====================================================================

export const firebaseConfig = {
  apiKey: "AIzaSyD5lMrpvFK4zEZLYZE3C8kuckZIgSXWTKc",
  authDomain: "dolce-vida.firebaseapp.com",
  projectId: "dolce-vida",
  storageBucket: "dolce-vida.firebasestorage.app",
  messagingSenderId: "886389137323",
  appId: "1:886389137323:web:60d886d356e73d7b0f7cee"
};
/* Ejemplo:
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "dolce-vida-xxxx.firebaseapp.com",
  projectId: "dolce-vida-xxxx",
  storageBucket: "dolce-vida-xxxx.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
*/

// Nombre de la "carpeta" del negocio dentro de la base de datos
export const negocioId = 'dolce-vida';
