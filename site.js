/* Yumuşak kar: küçük, yavaş, hafifçe salınan taneler. Ayarlar aşağıda. */
const KAR = { yogunluk: 14000, hiz: 1, boyut: 1 };   // yogunluk: küçüldükçe daha çok kar

const tuval = document.getElementById("snow");
const c = tuval.getContext("2d");
const az = matchMedia("(prefers-reduced-motion: reduce)");
let en, boy, taneler = [], onceki = 0;

const tane = (y) => {
  const d = Math.random();                 // derinlik: uzak taneler küçük, soluk, yavaş
  return { x: Math.random() * en, y: y ?? -8, d,
           r: (0.8 + d * 2.4) * KAR.boyut, v: (14 + d * 30) * KAR.hiz,
           a: 0.25 + d * 0.55, f: Math.random() * 6.28 };
};

function boyutla() {
  const o = Math.min(devicePixelRatio || 1, 2);
  en = innerWidth; boy = innerHeight;
  tuval.width = en * o; tuval.height = boy * o;
  c.setTransform(o, 0, 0, o, 0, 0);
  const adet = Math.min(140, Math.round(en * boy / KAR.yogunluk));
  taneler = Array.from({ length: adet }, () => tane(Math.random() * boy));
  ciz(0);
}

function ciz(dt) {
  c.clearRect(0, 0, en, boy);
  for (const t of taneler) {
    t.f += dt * 0.8;
    t.y += t.v * dt;
    t.x += Math.sin(t.f) * 12 * dt;
    if (t.y > boy + 8) Object.assign(t, tane());
    const g = c.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.r * 1.6);
    g.addColorStop(0, `rgba(255,255,255,${t.a})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(t.x, t.y, t.r * 1.6, 0, 6.29); c.fill();
  }
}

function dongu(an) {
  const dt = Math.min((an - onceki) / 1000, 0.05);
  onceki = an;
  if (!az.matches) ciz(dt);
  requestAnimationFrame(dongu);
}
addEventListener("resize", boyutla);
boyutla();
requestAnimationFrame(dongu);

/* Kaydırınca beliren kutular */
if ("IntersectionObserver" in window) {
  document.documentElement.classList.add("js");
  const gozcu = new IntersectionObserver((girisler) => girisler.forEach((g) => {
    if (g.isIntersecting) { g.target.classList.add("in"); gozcu.unobserve(g.target); }
  }), { threshold: 0.1 });
  document.querySelectorAll(".rv").forEach((el) => gozcu.observe(el));
}

/* Komut arama ve kategori sekmeleri */
const ara = document.getElementById("ara");
if (ara) {
  let kategori = "";
  const komutlar = [...document.querySelectorAll(".cmd")];
  const sekmeler = [...document.querySelectorAll(".tabs button")];
  const suz = () => {
    const q = ara.value.toLocaleLowerCase("tr").trim().replace(/^mv!/, "");
    let n = 0;
    for (const k of komutlar) {
      const uyar = (!kategori || k.dataset.k === kategori) && k.textContent.toLocaleLowerCase("tr").includes(q);
      k.hidden = !uyar;
      if (uyar) n++;
    }
    document.getElementById("say").textContent = n ? `${n} komut` : "Aradığın komut bulunamadı.";
  };
  ara.addEventListener("input", suz);
  sekmeler.forEach((b) => b.addEventListener("click", () => {
    kategori = b.dataset.k;
    sekmeler.forEach((x) => x.classList.toggle("on", x === b));
    suz();
  }));
}
