import React, { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { onSnapshot, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db, siteRef } from "./firebase";
import { DEFAULTS, price } from "./lib";
import "./style.css";

const Admin = lazy(() => import("./admin.jsx")); // customers never download it

const T = {
  fr: { catalog: "Catalogue", quote: "Devis", gallery: "Réalisations", all: "Tous", product: "Produit", profile: "Profilé", glass: "Vitrage", color: "Couleur", width: "Largeur", height: "Hauteur", qty: "Quantité", install: "Avec pose", area: "Surface", material: "Profilé et vitrage", hardware: "Accessoires", fitting: "Pose", discount: "Remise", vat: "TVA", total: "Total estimé", send: "Envoyer sur WhatsApp", bad: "Vérifiez les dimensions (0,2 à 10 m) et la quantité.", note: "Estimation à confirmer après prise de mesures.", hello: "Bonjour, je souhaite un devis :", cur: "DH" },
  ar: { catalog: "الكتالوغ", quote: "تقدير الثمن", gallery: "أشغالنا", all: "الكل", product: "المنتوج", profile: "البروفيلي", glass: "الزجاج", color: "اللون", width: "العرض", height: "الارتفاع", qty: "الكمية", install: "مع التركيب", area: "المساحة", material: "البروفيلي والزجاج", hardware: "الإكسسوارات", fitting: "التركيب", discount: "التخفيض", vat: "الضريبة", total: "المجموع التقريبي", send: "أرسل عبر واتساب", bad: "تحقق من القياسات (من 0.2 إلى 10 م) ومن الكمية.", note: "ثمن تقريبي يتم تأكيده بعد أخذ القياسات.", hello: "السلام عليكم، أريد تقدير ثمن:", cur: "درهم" },
};
const visible = (list) => list.filter((x) => x.on);

function Site({ data }) {
  const [lang, setLang] = useState("ar");
  const [filter, setFilter] = useState("all");
  const [f, setF] = useState({ product: "", profile: "", glass: "", color: "", w: "150", h: "120", qty: "1", install: true });
  const [unit, setUnit] = useState("cm");
  const t = T[lang];
  const name = (o) => (lang === "fr" ? o.fr : o.ar);
  const tx = (o, k) => o[k + (lang === "fr" ? "Fr" : "Ar")];
  const money = (v) => `${Math.round(v).toLocaleString("fr-MA")} ${t.cur}`;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = tx(data.brand, "name");
  }, [lang, data]);

  const { brand, content, rules } = data;
  const profiles = visible(data.profiles);
  const products = visible(data.products).filter((p) => profiles.some((x) => x.types.includes(p.id)));
  const pick = (list, id) => list.find((x) => x.id === id) || list[0];
  const product = pick(products, f.product);
  const options = profiles.filter((p) => p.types.includes(product?.id));
  const prof = pick(options, f.profile);
  const glasses = visible(data.glasses).filter((g) => prof?.glass.includes(g.id));
  const glass = pick(glasses, f.glass);
  const colors = visible(data.colors);
  const color = pick(colors, f.color);

  const num = (v) => parseFloat(String(v).replace(",", "."));
  const div = unit === "cm" ? 100 : 1;
  const w = num(f.w) / div, h = num(f.h) / div, qty = Number(f.qty);
  const ok = product && prof && color && w >= 0.2 && w <= 10 && h >= 0.2 && h <= 10 && Number.isInteger(qty) && qty > 0;
  const p = ok ? price(rules, { product, profile: prof, glass, color, w, h, qty, install: f.install }) : null;

  const message = p && [t.hello, `${t.product}: ${name(product)}`, `${t.profile}: ${name(prof)}`, glass && `${t.glass}: ${name(glass)}`, `${t.color}: ${name(color)}`,
    `${t.width} × ${t.height}: ${Math.round(w * 100)} × ${Math.round(h * 100)} cm`, `${t.qty}: ${qty}`, f.install && t.install, `${t.total}: ${money(p.total)}`].filter(Boolean).join("\n");
  const log = () => addDoc(collection(db, "quotes"), { message, total: Math.round(p.total), at: serverTimestamp() }).catch(console.error);

  const switchUnit = (u) => {
    if (u === unit) return;
    const conv = (v) => (isNaN(num(v)) ? v : String(+(u === "m" ? num(v) / 100 : num(v) * 100).toFixed(2)));
    setF({ ...f, w: conv(f.w), h: conv(f.h) });
    setUnit(u);
  };
  const select = (key, list, current) => (
    <label className="text-sm">{t[key]}
      <select className="in" value={current?.id || ""} onChange={set(key)} disabled={!list.length}>
        {list.map((o) => <option key={o.id} value={o.id}>{name(o)}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <header className="bg-white p-3 flex flex-wrap justify-between items-center gap-2">
        <strong className="flex items-center gap-2">{brand.logo && <img src={brand.logo} alt="" className="h-10" />}{tx(brand, "name")}</strong>
        <nav className="flex gap-3 items-center text-sm">
          <a href="#catalog">{t.catalog}</a><a href="#quote">{t.quote}</a><a href="#gallery">{t.gallery}</a>
          <button className="btn" onClick={() => setLang(lang === "ar" ? "fr" : "ar")}>{lang === "ar" ? "Français" : "العربية"}</button>
        </nav>
      </header>
      <main className="max-w-6xl mx-auto p-4">
        <section className="grid md:grid-cols-2 gap-6 items-center py-8">
          <div>
            <h1 className="text-3xl md:text-5xl font-extrabold leading-snug">{tx(content, "hero")}</h1>
            <p className="mt-3">{tx(content, "sub")}</p>
            <p className="mt-2 font-bold">{tx(brand, "city")}</p>
            <a href="#quote" className="btn pri mt-4">{t.quote}</a>
          </div>
          {content.heroImage && <img src={content.heroImage} alt="" className="w-full h-72 md:h-96 object-cover" />}
        </section>

        <section id="catalog" className="py-8">
          <h2>{t.catalog}</h2>
          <div className="flex flex-wrap gap-2 mb-3 text-sm">
            {[{ id: "all", fr: t.all, ar: t.all }, ...products].map((x) => (
              <button key={x.id} className={`btn ${filter === x.id ? "on" : ""}`} onClick={() => setFilter(x.id)}>{name(x)}</button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {profiles.filter((x) => filter === "all" || x.types.includes(filter)).map((x) => (
              <article key={x.id} className="box">
                {x.image && <img src={x.image} alt={name(x)} loading="lazy" className="w-full h-44 object-cover mb-2" />}
                <h3 className="font-bold">{name(x)}</h3>
                <p className="text-sm">{tx(x, "spec")}</p>
                <div className="flex gap-2 my-2">{colors.map((c) => <i key={c.id} title={name(c)} className="w-6 h-6 border" style={{ background: c.hex }} />)}</div>
                <a href="#quote" className="btn" onClick={() => setF({ ...f, product: x.types.includes(filter) ? filter : x.types[0], profile: x.id })}>{t.quote}</a>
              </article>
            ))}
          </div>
        </section>

        <section id="quote" className="py-8">
          <h2>{t.quote}</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="box grid grid-cols-2 gap-3 content-start">
              {select("product", products, product)}{select("profile", options, prof)}{select("glass", glasses, glass)}{select("color", colors, color)}
              <div className="col-span-2 flex gap-2">{["cm", "m"].map((u) => <button key={u} className={`btn ${unit === u ? "on" : ""}`} onClick={() => switchUnit(u)}>{u}</button>)}</div>
              {[["w", "width"], ["h", "height"], ["qty", "qty"]].map(([k, l]) => (
                <label key={k} className="text-sm">{t[l]}<input className="in" inputMode="decimal" value={f[k]} onChange={set(k)} /></label>
              ))}
              <label className="self-end"><input type="checkbox" checked={f.install} onChange={set("install")} /> {t.install}</label>
            </div>
            <div className="box" aria-live="polite">
              {!p ? <p>{t.bad}</p> : (
                <>
                  <p className="flex justify-between border-b py-1"><span>{t.area}</span><bdi>{p.area.toFixed(2)} m²</bdi></p>
                  {["material", "hardware", "fitting", "discount", "vat"].filter((k) => p[k]).map((k) => (
                    <p key={k} className="flex justify-between border-b py-1"><span>{t[k]}</span><bdi>{k === "discount" ? "−" : ""}{money(p[k])}</bdi></p>
                  ))}
                  <p className="text-2xl font-bold my-3">{t.total}: <bdi>{money(p.total)}</bdi></p>
                  <a className="btn pri w-full text-center" target="_blank" rel="noopener" onClick={log} href={`https://wa.me/${brand.whatsapp}?text=${encodeURIComponent(message)}`}>{t.send}</a>
                  <p className="text-xs mt-2">{t.note}</p>
                </>
              )}
            </div>
          </div>
        </section>

        <section id="gallery" className="py-8">
          <h2>{t.gallery}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visible(data.gallery).map((g) => (
              <article key={g.id} className="box">
                {g.image && <img src={g.image} alt={name(g)} loading="lazy" className="w-full h-56 object-cover" />}
                <h3 className="font-bold mt-2">{name(g)}</h3>
                <p className="text-sm">{tx(g, "note")}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="text-center p-6 text-sm">{tx(brand, "name")} <a className="underline ms-3" href="#admin">Admin</a></footer>
    </>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const h = () => setHash(location.hash);
    addEventListener("hashchange", h);
    return () => removeEventListener("hashchange", h);
  }, []);
  // Live listener: every dashboard save reaches open visitor pages immediately.
  useEffect(() => onSnapshot(siteRef, (s) => setData({ ...DEFAULTS, ...s.data() }), (e) => setError(e.message)), []);
  if (error) return <p className="p-6">تعذر تحميل الموقع / Chargement impossible. <small>{error}</small></p>;
  if (!data) return <p className="p-6">…</p>;
  return hash === "#admin" ? <Suspense fallback={<p className="p-6">…</p>}><Admin data={data} /></Suspense> : <Site data={data} />;
}

createRoot(document.getElementById("root")).render(<App />);
