"use client";

import Link from "next/link";
import { ArrowRight, MapPin, Users, CalendarDays, Gauge, ShieldCheck, Zap, Menu, X, ChevronRight } from "lucide-react";
import { useState } from "react";

const features = [
  { icon: MapPin, title: "Trouve des riders", text: "Découvre les conducteurs qui souhaitent rouler près de toi, quand ils choisissent de se rendre visibles.", href: "/carte" },
  { icon: CalendarDays, title: "Organise une balade", text: "Crée une sortie, propose un rendez-vous et rassemble des riders autour d'un itinéraire.", href: "/balades" },
  { icon: Gauge, title: "Choisis ta trottinette", text: "Compare les critères importants et trouve un modèle adapté à ton usage et à ton budget.", href: "/conseiller" },
  { icon: Users, title: "Rejoins la communauté", text: "Présente-toi, échange des conseils et partage tes expériences avec d'autres passionnés.", href: "/communaute" }
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand"><span className="brand-mark"><Zap size={21} fill="currentColor"/></span><span>RIDING <b>FRIENDS</b></span></Link>
        <nav className={menuOpen ? "nav nav-open" : "nav"}>
          <Link href="/carte" onClick={() => setMenuOpen(false)}>Carte des riders</Link>
          <Link href="/balades" onClick={() => setMenuOpen(false)}>Balades</Link>
          <Link href="/conseiller" onClick={() => setMenuOpen(false)}>Conseiller</Link>
          <Link href="/communaute" onClick={() => setMenuOpen(false)}>Communauté</Link>
        </nav>
        <div className="top-actions"><Link className="button button-outline small" href="/connexion">Se connecter</Link><Link className="button button-green small" href="/inscription">Rejoindre</Link></div>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Ouvrir le menu">{menuOpen ? <X/> : <Menu/>}</button>
      </header>

      <section className="hero">
        <div className="hero-glow"/>
        <div className="hero-content">
          <div className="eyebrow"><span className="live-dot"/> LA COMMUNAUTÉ DES RIDERS</div>
          <h1>La route est<br/>meilleure <span>ensemble.</span></h1>
          <p className="hero-copy">Rencontre des conducteurs près de toi, organise des balades et trouve la trottinette qui te correspond. La prochaine sortie commence ici.</p>
          <div className="hero-buttons"><Link className="button button-green" href="/inscription">Rejoindre Riding Friends <ArrowRight size={17}/></Link><Link className="button button-ghost" href="/carte">Explorer la carte</Link></div>
          <div className="hero-proof"><div className="avatar-stack"><i>R</i><i>M</i><i>A</i><i>+</i></div><span>Une communauté qui se construit avec toi</span></div>
        </div>
        <div className="hero-art" aria-label="Illustration de trottinette électrique">
          <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
          <div className="art-tag tag-top"><MapPin size={15}/> Des riders près de toi</div>
          <div className="scooter-scene"><div className="scooter-wheel wheel-left"/><div className="scooter-wheel wheel-right"/><div className="scooter-deck"/><div className="scooter-stem"/><div className="scooter-handle"/></div>
          <div className="art-tag tag-bottom"><span className="live-dot"/> Prêt pour ta prochaine balade ?</div>
          <div className="art-caption">RIDE TOGETHER. GO FURTHER.</div>
        </div>
        <div className="hero-bottom"><span>01 / 04</span><span>RENCONTRE · ROULE · PARTAGE</span><span>FRANCE <span className="green">↗</span></span></div>
      </section>

      <section className="section section-intro">
        <div className="section-kicker">BIENVENUE DANS LE MOUVEMENT</div>
        <div className="intro-grid"><h2>Ta passion mérite<br/>une <span>communauté.</span></h2><p>Que tu utilises ta trottinette pour tes trajets quotidiens ou pour le plaisir, Riding Friends te permet de connecter avec celles et ceux qui partagent la même envie de rouler.</p></div>
      </section>

      <section className="section feature-section">
        <div className="section-heading"><div><div className="section-kicker">TOUT AU MÊME ENDROIT</div><h2>Plus qu'un trajet.<br/><span>Une expérience.</span></h2></div><p>Les outils essentiels pour profiter pleinement de tes sorties en trottinette.</p></div>
        <div className="feature-grid">{features.map((f, i) => <Link className="feature-card" href={f.href} key={f.title}><div className="feature-number">0{i+1}</div><div className="feature-icon"><f.icon size={23}/></div><h3>{f.title}</h3><p>{f.text}</p><span className="feature-link">Découvrir <ArrowRight size={15}/></span></Link>)}</div>
      </section>

      <section className="community-banner"><div><div className="section-kicker">ON SE RETROUVE SUR LA ROUTE ?</div><h2>Ta prochaine balade<br/>commence <span>ici.</span></h2><p>Crée ton profil et rejoins les premiers membres de Riding Friends.</p><Link className="button button-green" href="/inscription">Créer mon compte <ArrowRight size={17}/></Link></div><div className="banner-symbol"><Zap size={150} strokeWidth={1}/></div></section>

      <footer className="footer"><Link href="/" className="brand"><span className="brand-mark"><Zap size={19} fill="currentColor"/></span><span>RIDING <b>FRIENDS</b></span></Link><span>Ne roule plus jamais seul.</span><div><Link href="/confidentialite">Confidentialité</Link><Link href="/mentions-legales">Mentions légales</Link></div><small>© {new Date().getFullYear()} Riding Friends. Projet communautaire indépendant.</small></footer>
    </main>
  );
}
