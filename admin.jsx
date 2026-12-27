import React, { useEffect, useRef, useState } from "react";
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "firebase/auth";
import { setDoc, getDoc, doc, collection, query, orderBy, limit, getDocs } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { auth, db, storage, siteRef } from "./firebase";
import { DEFAULTS } from "./lib";

const LABELS = { basePrice: "Prix de base / m²", price: "Supplément / m²", minArea: "Surface minimale (m²)", waste: "Chutes %", installM2: "Pose / m²", installMin: "Pose minimum", discount: "Remise %", vat: "TVA % (0 = sans)", factor: "Coefficient", hwPiece: "Quincaillerie / pièce", hwMetre: "Quincaillerie / mètre", pct: "Supplément couleur %", on: "Visible" };
const TABS = { "Prix": ["rules", "products", "glasses", "colors"], "Catalogue": ["profiles"], "Galerie": ["gallery"], "Contenu": ["brand", "content"], "Devis": [] };
const IMAGE_KEYS = ["image", "logo", "heroImage"];

// Shrinks phone photos before upload (faster site, smaller storage bill).
async function shrink(file, type) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * k; c.height = img.height * k;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, type, 0.82));
}

export default function Admin({ data }) {
  const [user, setUser] = useState(undefined);
  const [allowed, setAllowed] = useState(false);
  const [draft, setDraft] = useState(() => structuredClone(data));
  const latest = useRef(draft); // avoids losing edits made while a photo is uploading
  const [tab, setTab] = useState("Prix");
  const [msg, setMsg] = useState("");
  const [quotes, setQuotes] = useState([]);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setAllowed(u ? (await getDoc(doc(db, "admins", u.uid)).catch(() => null))?.exists() ?? false : false);
    setUser(u);
  }), []);
  useEffect(() => {
    if (allowed && tab === "Devis")
      getDocs(query(collection(db, "quotes"), orderBy("at", "desc"), limit(100))).then((s) => setQuotes(s.docs.map((d) => ({ id: d.id, ...d.data() })))).catch((e) => setMsg(e.message));
  }, [tab, allowed]);

  const change = (fn) => {
    const next = structuredClone(latest.current);
    fn(next);
    latest.current = next; setDraft(next); setMsg("Modifications non enregistrées");
  };
  const save = async () => {
    setMsg("Enregistrement…");
    try { await setDoc(siteRef, latest.current); setMsg("✔ Publié pour tous les clients"); return true; }
    catch (e) { setMsg("Erreur : " + e.message); return false; }
  };
  // section + optional item id, so reordering during an upload is safe
  const target = (d, section, id) => (id ? d[section].find((x) => x.id === id) : d[section]);

  const upload = async (file, section, id, key) => {
    if (!file) return;
    setMsg("Téléversement…");
    try {
      const type = key === "logo" ? "image/png" : "image/jpeg";
      const fileRef = ref(storage, `site/${crypto.randomUUID()}.${type.split("/")[1]}`);
      await uploadBytes(fileRef, await shrink(file, type), { contentType: type });
      const url = await getDownloadURL(fileRef);
      const old = target(latest.current, section, id)?.[key];
      change((d) => { const o = target(d, section, id); if (o) o[key] = url; });
      if ((await save()) && old) deleteObject(ref(storage, old)).catch(() => {});
    } catch (e) { setMsg("Erreur image : " + e.message); }
  };

  const field = (section, id, key, value) => {
    const k = section + id + key;
    const put = (v) => change((d) => { target(d, section, id)[key] = v; });
    if (key === "id") return null;
    if (IMAGE_KEYS.includes(key)) return (
      <div key={k} className="col-span-full">
        {value && <img src={value} alt="" className="h-28 mb-1" />}
        <label className="btn text-sm">📷 {value ? "Remplacer" : "Ajouter"} ({key})
          <input type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files[0], section, id, key); e.target.value = ""; }} />
        </label>
      </div>
    );
    if (Array.isArray(value)) return (
      <fieldset key={k} className="col-span-full text-sm"><legend>{key === "types" ? "Produits" : "Vitrages"}</legend>
        {draft[key === "types" ? "products" : "glasses"].map((o) => (
          <label key={o.id} className="inline-block me-3"><input type="checkbox" checked={value.includes(o.id)} onChange={(e) => put(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} /> {o.fr}</label>
        ))}
      </fieldset>
    );
    if (typeof value === "boolean") return <label key={k}><input type="checkbox" checked={value} onChange={(e) => put(e.target.checked)} /> {LABELS[key] || key}</label>;
    const numeric = typeof value === "number";
    return (
      <label key={k} className="text-sm">{LABELS[key] || key}
        <input className="in" type={numeric ? "number" : key === "hex" ? "color" : "text"} step="any" defaultValue={value}
          onChange={(e) => put(numeric ? Number(e.target.value) || 0 : key === "whatsapp" ? e.target.value.replace(/\D/g, "") : e.target.value)} />
      </label>
    );
  };
  const grid = (section, id, obj) => <div className="grid sm:grid-cols-3 gap-2">{Object.entries(obj).map(([k, v]) => field(section, id, k, v))}</div>;

  const add = (s) => change((d) => {
    const model = d[s][0] || DEFAULTS[s][0] || { on: true, fr: "", ar: "", noteFr: "", noteAr: "", image: "" };
    d[s].push({ ...structuredClone(model), id: crypto.randomUUID(), fr: "Nouveau", ar: "جديد", ...("image" in model && { image: "" }) });
  });
  const move = (s, i, step) => change((d) => { const j = i + step; if (d[s][j]) [d[s][i], d[s][j]] = [d[s][j], d[s][i]]; });

  const section = (s) => Array.isArray(draft[s]) ? (
    <section key={s}>
      <h3 className="font-bold my-2">{s} <button className="btn text-xs" onClick={() => add(s)}>+ Ajouter</button></h3>
      {draft[s].map((o, i) => (
        <details key={o.id} className="box mb-2">
          <summary>{o.fr} {!o.on && "(masqué)"}</summary>
          <div className="flex gap-2 my-2">
            <button className="btn" onClick={() => move(s, i, -1)}>↑</button>
            <button className="btn" onClick={() => move(s, i, 1)}>↓</button>
            <button className="btn text-red-700" onClick={() => confirm("Supprimer ?") && change((d) => { d[s] = d[s].filter((x) => x.id !== o.id); })}>Supprimer</button>
          </div>
          {grid(s, o.id, o)}
        </details>
      ))}
    </section>
  ) : <section key={s} className="box mb-3"><h3 className="font-bold mb-2">{s}</h3>{grid(s, null, draft[s])}</section>;

  const login = async (e) => {
    e.preventDefault();
    const { email, password } = e.target.elements;
    try { await signInWithEmailAndPassword(auth, email.value, password.value); setMsg(""); }
    catch { setMsg("Email ou mot de passe incorrect"); }
  };

  if (user === undefined) return <p className="p-6">…</p>;
  if (!user) return (
    <form onSubmit={login} className="box max-w-sm mx-auto mt-16 space-y-3" dir="ltr">
      <input name="email" type="email" required placeholder="Email" className="in" />
      <input name="password" type="password" required placeholder="Mot de passe" className="in" />
      <button className="btn pri">Connexion</button> <a href="#" className="ms-3 underline">Retour</a>
      <p className="text-red-700 text-sm">{msg}</p>
    </form>
  );
  if (!allowed) return <div className="p-6" dir="ltr">Ce compte n’est pas administrateur. UID : <code>{user.uid}</code> <button className="btn" onClick={() => signOut(auth)}>Quitter</button></div>;

  return (
    <div dir="ltr" className="max-w-4xl mx-auto p-3">
      <div className="sticky top-0 bg-white p-2 flex flex-wrap gap-2 items-center z-10 shadow">
        {Object.keys(TABS).map((k) => <button key={k} className={`btn ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{k}</button>)}
        <button className="btn pri ms-auto" onClick={save}>Enregistrer</button>
        <a className="btn" href="#">Voir le site</a>
        <button className="btn" onClick={() => signOut(auth)}>Quitter</button>
        <p className="w-full text-sm" role="status">{msg}</p>
      </div>
      {TABS[tab].map(section)}
      {tab === "Devis" && quotes.map((q) => (
        <details key={q.id} className="box mb-2">
          <summary>{q.at?.toDate().toLocaleString("fr-MA")} : {q.total} DH</summary>
          <pre className="whitespace-pre-wrap" dir="auto">{q.message}</pre>
        </details>
      ))}
    </div>
  );
}
