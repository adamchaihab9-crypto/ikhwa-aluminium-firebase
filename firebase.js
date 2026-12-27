import { initializeApp } from "firebase/app";
import { getFirestore, doc } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";
import config from "./firebase-config";

const app = initializeApp(config);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);
export const siteRef = doc(db, "site", "config"); // all public content lives here
